"use client";

import type { FormEvent } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { EventLog } from "web3";
import Web3 from "web3";

const POSTER_ADDRESS = "0x800Eea32ecE78Af837f7298C69307C6fFBDf078B";
const DEPLOY_BLOCK = 12283997;
const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";
const SEPOLIA_RPC_URL = "https://ethereum-sepolia-rpc.publicnode.com";
const SEPOLIA_CHAIN_ID_HEX = "0xaa36a7";
const SEPOLIA_EXPLORER = "https://sepolia.etherscan.io";
const SEPOLIA_CHAIN_PARAMS = {
  chainId: SEPOLIA_CHAIN_ID_HEX,
  chainName: "Sepolia",
  nativeCurrency: { name: "Sepolia Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: [SEPOLIA_RPC_URL],
  blockExplorerUrls: [SEPOLIA_EXPLORER],
};

const POSTER_ABI = [
  {
    anonymous: false,
    type: "event",
    name: "NewPost",
    inputs: [
      { indexed: true, name: "user", type: "address" },
      { indexed: false, name: "content", type: "string" },
      { indexed: true, name: "tag", type: "string" },
    ],
  },
  {
    type: "function",
    name: "post",
    stateMutability: "nonpayable",
    inputs: [
      { name: "content", type: "string" },
      { name: "tag", type: "string" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "tokenAddress",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "address" }],
  },
  {
    type: "function",
    name: "threshold",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "owner",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "address" }],
  },
  {
    type: "function",
    name: "setTokenAddress",
    stateMutability: "nonpayable",
    inputs: [{ name: "_newTokenAddress", type: "address" }],
    outputs: [],
  },
  {
    type: "function",
    name: "setThreshold",
    stateMutability: "nonpayable",
    inputs: [{ name: "_newThreshold", type: "uint256" }],
    outputs: [],
  },
] as const;

const TOKEN_ABI = [
  {
    type: "function",
    name: "name",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "string" }],
  },
  {
    type: "function",
    name: "symbol",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "string" }],
  },
  {
    type: "function",
    name: "decimals",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint8" }],
  },
  {
    type: "function",
    name: "balanceOf",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
  },
] as const;

const POST_FUNCTION = {
  name: "post",
  type: "function",
  inputs: [
    { name: "content", type: "string" },
    { name: "tag", type: "string" },
  ],
} as const;

const SET_TOKEN_ADDRESS_FUNCTION = {
  name: "setTokenAddress",
  type: "function",
  inputs: [{ name: "_newTokenAddress", type: "address" }],
} as const;

const SET_THRESHOLD_FUNCTION = {
  name: "setThreshold",
  type: "function",
  inputs: [{ name: "_newThreshold", type: "uint256" }],
} as const;

type Post = {
  id: string;
  user: string;
  content: string;
  tag: string;
  txHash: string;
  blockNumber: number;
};

type PosterConfig = {
  tokenAddress: string;
  threshold: bigint;
  owner: string;
  tokenName: string;
  tokenSymbol: string;
  tokenDecimals: number;
  balance: bigint;
  tokenError: string | null;
};

type EthereumProvider = {
  request: (args: { method: string; params?: unknown }) => Promise<unknown>;
  on?: (event: string, listener: (payload: unknown) => void) => void;
  removeListener?: (
    event: string,
    listener: (payload: unknown) => void,
  ) => void;
};

declare global {
  interface Window {
    ethereum?: EthereumProvider;
  }
}

function shortenAddress(address: string) {
  if (!address) return "";
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

function getErrorMessage(error: unknown, fallback: string) {
  if (error && typeof error === "object") {
    const code = (error as { code?: unknown }).code;
    if (code === -32002) {
      return "Запрос уже отправлен. Откройте MetaMask и подтвердите действие, затем попробуйте снова.";
    }
    if (code === 4001) {
      return "Вы отклонили запрос в MetaMask.";
    }
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim()) return message;
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

function toBigInt(value: unknown): bigint {
  if (typeof value === "bigint") return value;
  if (typeof value === "number") return BigInt(value);
  if (typeof value === "string" && value.trim()) return BigInt(value);
  return 0n;
}

function formatUnits(value: bigint, decimals: number) {
  const base = 10n ** BigInt(decimals);
  const whole = value / base;
  const fraction = value % base;

  if (fraction === 0n) return whole.toString();

  const fractionText = fraction
    .toString()
    .padStart(decimals, "0")
    .replace(/0+$/, "");

  return `${whole}.${fractionText}`;
}

function parseUnits(value: string, decimals: number) {
  const normalized = value.trim().replace(",", ".");

  if (!/^\d+(\.\d*)?$/.test(normalized)) {
    throw new Error("Введите корректное количество токенов.");
  }

  const [whole, fraction = ""] = normalized.split(".");

  if (fraction.length > decimals) {
    throw new Error(`Максимум ${decimals} знаков после запятой.`);
  }

  const paddedFraction = fraction.padEnd(decimals, "0");
  const base = 10n ** BigInt(decimals);

  return BigInt(whole) * base + BigInt(paddedFraction || "0");
}

function formatTokenAmount(value: bigint, decimals: number, symbol: string) {
  return `${formatUnits(value, decimals)} ${symbol || "TOKEN"}`;
}

async function waitForReceipt(web3: Web3, hash: string, timeoutMs = 180000) {
  const startedAt = Date.now();

  while (Date.now() - startedAt < timeoutMs) {
    const receipt = await web3.eth.getTransactionReceipt(hash);
    if (receipt) return receipt;
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }

  throw new Error("Транзакция не подтвердилась за отведенное время.");
}

async function sendPosterTransaction(web3: Web3, from: string, data: string) {
  const ethereum = window.ethereum;
  if (!ethereum) {
    throw new Error("MetaMask не найден.");
  }

  const txHash = (await ethereum.request({
    method: "eth_sendTransaction",
    params: [{ from, to: POSTER_ADDRESS, data }],
  })) as string | undefined;

  if (!txHash) {
    throw new Error("MetaMask не вернул хеш транзакции.");
  }

  const receipt = await waitForReceipt(web3, txHash);
  return { txHash, receipt };
}

async function loadPosterConfig(
  web3: Web3,
  account: string | null,
): Promise<PosterConfig> {
  const poster = new web3.eth.Contract(POSTER_ABI, POSTER_ADDRESS);
  const [tokenAddressRaw, thresholdRaw, ownerRaw] = await Promise.all([
    poster.methods.tokenAddress().call(),
    poster.methods.threshold().call(),
    poster.methods.owner().call(),
  ]);

  const tokenAddress = String(tokenAddressRaw);
  const threshold = toBigInt(thresholdRaw);
  const owner = String(ownerRaw);

  let tokenName = "Токен";
  let tokenSymbol = "TOKEN";
  let tokenDecimals = 18;
  let balance = 0n;
  let tokenError: string | null = null;

  if (tokenAddress.toLowerCase() === ZERO_ADDRESS) {
    tokenError = "Адрес токена ещё не настроен владельцем контракта.";
  } else {
    try {
      const token = new web3.eth.Contract(TOKEN_ABI, tokenAddress);
      const [nameRaw, symbolRaw, decimalsRaw] = await Promise.all([
        token.methods.name().call(),
        token.methods.symbol().call(),
        token.methods.decimals().call(),
      ]);

      tokenName = String(nameRaw || tokenName);
      tokenSymbol = String(symbolRaw || tokenSymbol);
      tokenDecimals = Number(decimalsRaw);

      if (account) {
        balance = toBigInt(await token.methods.balanceOf(account).call());
      }
    } catch (err) {
      tokenError = getErrorMessage(
        err,
        "Не удалось прочитать данные ERC-20 токена.",
      );
    }
  }

  return {
    tokenAddress,
    threshold,
    owner,
    tokenName,
    tokenSymbol,
    tokenDecimals,
    balance,
    tokenError,
  };
}

async function fetchPosts(web3: Web3): Promise<Post[]> {
  const contract = new web3.eth.Contract(POSTER_ABI, POSTER_ADDRESS);
  const events = await contract.getPastEvents("NewPost", {
    fromBlock: DEPLOY_BLOCK,
    toBlock: "latest",
  });
  const logs = events.filter(
    (event): event is EventLog => typeof event !== "string",
  );

  const items = await Promise.all(
    logs.map(async (event) => {
      const txHash = event.transactionHash ?? "";
      let rawTag = "";

      if (txHash) {
        try {
          const tx = await web3.eth.getTransaction(txHash);
          if (tx?.input) {
            const decoded = web3.eth.abi.decodeParameters(
              ["string", "string"],
              tx.input.slice(10),
            );
            rawTag = String(decoded[1] ?? "");
          }
        } catch {
          rawTag = "";
        }
      }

      return {
        id: `${txHash}-${String(event.logIndex ?? 0)}`,
        user: String(event.returnValues.user ?? ""),
        content: String(event.returnValues.content ?? ""),
        tag: rawTag,
        txHash,
        blockNumber: Number(event.blockNumber ?? 0),
      } satisfies Post;
    }),
  );

  items.sort((a, b) => b.blockNumber - a.blockNumber);
  return items;
}

export default function Home() {
  const web3 = useMemo(() => new Web3(SEPOLIA_RPC_URL), []);

  const [account, setAccount] = useState<string | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [posterConfig, setPosterConfig] = useState<PosterConfig | null>(null);
  const [content, setContent] = useState("");
  const [tag, setTag] = useState("");
  const [filter, setFilter] = useState("all");
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [posting, setPosting] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);
  const [newTokenAddress, setNewTokenAddress] = useState("");
  const [newThreshold, setNewThreshold] = useState("");

  const walletRequestRef = useRef<Promise<string> | null>(null);
  const accountRef = useRef<string | null>(null);

  useEffect(() => {
    accountRef.current = account;
  }, [account]);

  const loadConfig = useCallback(
    async (address: string | null) => {
      await Promise.resolve();
      setLoadingConfig(true);
      try {
        const config = await loadPosterConfig(web3, address);
        setPosterConfig(config);
        setConfigError(config.tokenError);
        setNewTokenAddress(config.tokenAddress);
        setNewThreshold(formatUnits(config.threshold, config.tokenDecimals));
      } catch (err) {
        setPosterConfig(null);
        setConfigError(
          getErrorMessage(err, "Не удалось загрузить настройки Poster"),
        );
      } finally {
        setLoadingConfig(false);
      }
    },
    [web3],
  );

  const refreshPosts = useCallback(async () => {
    await Promise.resolve();
    setLoadingPosts(true);
    try {
      const items = await fetchPosts(web3);
      setPosts(items);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Не удалось загрузить посты из блокчейна",
      );
    } finally {
      setLoadingPosts(false);
    }
  }, [web3]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refreshPosts();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [refreshPosts]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadConfig(account);
    }, 0);

    return () => window.clearTimeout(timer);
  }, [account, loadConfig]);

  useEffect(() => {
    const ethereum = window.ethereum;
    if (!ethereum) return;

    void ethereum
      .request({ method: "eth_accounts" })
      .then((accounts) => {
        const list = accounts as string[];
        if (list?.[0]) setAccount(list[0]);
      })
      .catch(() => undefined);

    if (!ethereum.on) return;

    const handleAccountsChanged = (accounts: unknown) => {
      const next =
        Array.isArray(accounts) && typeof accounts[0] === "string"
          ? accounts[0]
          : null;
      setAccount(next);
    };

    const handleChainChanged = () => {
      void refreshPosts();
      void loadConfig(accountRef.current);
    };

    ethereum.on("accountsChanged", handleAccountsChanged);
    ethereum.on("chainChanged", handleChainChanged);

    return () => {
      ethereum.removeListener?.("accountsChanged", handleAccountsChanged);
      ethereum.removeListener?.("chainChanged", handleChainChanged);
    };
  }, [loadConfig, refreshPosts]);

  const ensureWallet = useCallback(() => {
    if (walletRequestRef.current) {
      return walletRequestRef.current;
    }

    const request = (async () => {
      const ethereum = window.ethereum;
      if (!ethereum) {
        throw new Error(
          "MetaMask не найден. Установите расширение MetaMask и обновите страницу.",
        );
      }

      let accounts = (await ethereum.request({
        method: "eth_accounts",
      })) as string[];

      if (!accounts?.length) {
        accounts = (await ethereum.request({
          method: "eth_requestAccounts",
        })) as string[];
      }

      const from = accounts?.[0];
      if (!from) {
        throw new Error("В MetaMask нет доступного аккаунта.");
      }

      const chainId = (await ethereum.request({
        method: "eth_chainId",
      })) as string;

      if (chainId !== SEPOLIA_CHAIN_ID_HEX) {
        try {
          await ethereum.request({
            method: "wallet_switchEthereumChain",
            params: [{ chainId: SEPOLIA_CHAIN_ID_HEX }],
          });
        } catch (switchError) {
          const code = (switchError as { code?: number }).code;

          if (code === 4902) {
            await ethereum.request({
              method: "wallet_addEthereumChain",
              params: [SEPOLIA_CHAIN_PARAMS],
            });
          } else {
            throw switchError;
          }
        }
      }

      return from;
    })();

    walletRequestRef.current = request;

    const clear = () => {
      if (walletRequestRef.current === request) {
        walletRequestRef.current = null;
      }
    };

    void request.then(clear, clear);

    return request;
  }, []);

  const connect = async () => {
    setError(null);
    setStatus(null);
    setConnecting(true);

    try {
      const from = await ensureWallet();
      setAccount(from);
    } catch (err) {
      setError(getErrorMessage(err, "Не удалось подключить кошелек"));
    } finally {
      setConnecting(false);
    }
  };

  const refreshAll = useCallback(async () => {
    setError(null);
    setStatus(null);
    await Promise.all([refreshPosts(), loadConfig(account)]);
  }, [account, loadConfig, refreshPosts]);

  const submitPost = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setStatus(null);

    if (!content.trim() || !tag.trim()) {
      setError("Заполните текст поста и тег.");
      return;
    }

    if (!account) {
      setError("Сначала подключите кошелек.");
      return;
    }

    setPosting(true);

    try {
      const from = await ensureWallet();
      setAccount(from);

      const freshConfig = await loadPosterConfig(web3, from);

      if (freshConfig.tokenAddress.toLowerCase() === ZERO_ADDRESS) {
        throw new Error("Владелец ещё не настроил адрес токена в Poster.");
      }

      if (freshConfig.balance < freshConfig.threshold) {
        throw new Error(
          `Недостаточно токенов. Нужно ${formatTokenAmount(
            freshConfig.threshold,
            freshConfig.tokenDecimals,
            freshConfig.tokenSymbol,
          )}, на балансе ${formatTokenAmount(
            freshConfig.balance,
            freshConfig.tokenDecimals,
            freshConfig.tokenSymbol,
          )}.`,
        );
      }

      const data = web3.eth.abi.encodeFunctionCall(POST_FUNCTION, [
        content.trim(),
        tag.trim(),
      ]);

      setStatus("Транзакция отправлена. Ожидание подтверждения...");
      const { receipt } = await sendPosterTransaction(web3, from, data);

      if (!receipt.status) {
        throw new Error("Транзакция завершилась с ошибкой.");
      }

      setContent("");
      setTag("");
      setStatus("Пост опубликован.");
      await Promise.all([refreshPosts(), loadConfig(from)]);
    } catch (err) {
      setError(getErrorMessage(err, "Не удалось опубликовать пост"));
    } finally {
      setPosting(false);
    }
  };

  const submitTokenAddress = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setStatus(null);

    if (!account || !posterConfig) {
      setError("Сначала подключите кошелек.");
      return;
    }

    if (!isOwner) {
      setError("Менять настройки может только владелец контракта.");
      return;
    }

    const address = newTokenAddress.trim();
    if (!web3.utils.isAddress(address)) {
      setError("Введите корректный адрес ERC-20 токена.");
      return;
    }

    setSavingConfig(true);

    try {
      const from = await ensureWallet();
      setAccount(from);
      const data = web3.eth.abi.encodeFunctionCall(
        SET_TOKEN_ADDRESS_FUNCTION,
        [address],
      );

      setStatus("Транзакция setTokenAddress отправлена. Ожидание подтверждения...");
      const { receipt } = await sendPosterTransaction(web3, from, data);

      if (!receipt.status) {
        throw new Error("Транзакция setTokenAddress завершилась с ошибкой.");
      }

      setStatus("Адрес токена обновлен.");
      await loadConfig(from);
    } catch (err) {
      setError(getErrorMessage(err, "Не удалось обновить адрес токена"));
    } finally {
      setSavingConfig(false);
    }
  };

  const submitThreshold = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setStatus(null);

    if (!account || !posterConfig) {
      setError("Сначала подключите кошелек.");
      return;
    }

    if (!isOwner) {
      setError("Менять настройки может только владелец контракта.");
      return;
    }

    let thresholdUnits: bigint;

    try {
      thresholdUnits = parseUnits(newThreshold, posterConfig.tokenDecimals);
    } catch (err) {
      setError(getErrorMessage(err, "Некорректный порог токенов"));
      return;
    }

    if (thresholdUnits <= 0n) {
      setError("Порог должен быть больше нуля.");
      return;
    }

    setSavingConfig(true);

    try {
      const from = await ensureWallet();
      setAccount(from);
      const data = web3.eth.abi.encodeFunctionCall(SET_THRESHOLD_FUNCTION, [
        thresholdUnits.toString(),
      ]);

      setStatus("Транзакция setThreshold отправлена. Ожидание подтверждения...");
      const { receipt } = await sendPosterTransaction(web3, from, data);

      if (!receipt.status) {
        throw new Error("Транзакция setThreshold завершилась с ошибкой.");
      }

      setStatus("Порог обновлен.");
      await loadConfig(from);
    } catch (err) {
      setError(getErrorMessage(err, "Не удалось обновить порог токенов"));
    } finally {
      setSavingConfig(false);
    }
  };

  const tags = useMemo(() => {
    const unique = new Set<string>();
    for (const post of posts) {
      if (post.tag) unique.add(post.tag);
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [posts]);

  const visiblePosts = useMemo(() => {
    if (filter === "all") return posts;
    return posts.filter((post) => post.tag === filter);
  }, [posts, filter]);

  const isOwner = Boolean(
    account &&
      posterConfig &&
      account.toLowerCase() === posterConfig.owner.toLowerCase(),
  );

  const hasEnoughTokens = Boolean(
    account &&
      posterConfig &&
      posterConfig.tokenAddress.toLowerCase() !== ZERO_ADDRESS &&
      posterConfig.balance >= posterConfig.threshold,
  );

  const missingTokens =
    posterConfig && posterConfig.balance < posterConfig.threshold
      ? posterConfig.threshold - posterConfig.balance
      : 0n;

  const accessState = useMemo(() => {
    if (loadingConfig) {
      return {
        title: "Проверка доступа",
        description: "Загружаем адрес токена, порог и баланс кошелька.",
        tone: "neutral" as const,
      };
    }

    if (!posterConfig) {
      return {
        title: "Настройки недоступны",
        description: configError ?? "Не удалось прочитать данные Poster.",
        tone: "warning" as const,
      };
    }

    if (posterConfig.tokenAddress.toLowerCase() === ZERO_ADDRESS) {
      return {
        title: "Токен не настроен",
        description: "Владелец контракта ещё не указал адрес ERC-20 токена.",
        tone: "warning" as const,
      };
    }

    if (!account) {
      return {
        title: "Кошелек не подключен",
        description: "Подключите MetaMask, чтобы проверить баланс токена.",
        tone: "neutral" as const,
      };
    }

    if (hasEnoughTokens) {
      return {
        title: "Доступ открыт",
        description: "",
        tone: "success" as const,
      };
    }

    return {
      title: "Недостаточно токенов",
      description: `Не хватает ${formatTokenAmount(
        missingTokens,
        posterConfig.tokenDecimals,
        posterConfig.tokenSymbol,
      )}.`,
      tone: "warning" as const,
    };
  }, [
    account,
    configError,
    hasEnoughTokens,
    loadingConfig,
    missingTokens,
    posterConfig,
  ]);

  const accessToneClass =
    accessState.tone === "success"
      ? "border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100"
      : accessState.tone === "warning"
        ? "border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100"
        : "border-zinc-200 bg-white text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100";

  const canPost = Boolean(
    account && posterConfig && hasEnoughTokens && !loadingConfig,
  );

  const tokenSymbol = posterConfig?.tokenSymbol || "SC";
  const tokenDecimals = posterConfig?.tokenDecimals ?? 18;
  const thresholdText = posterConfig
    ? formatTokenAmount(
        posterConfig.threshold,
        posterConfig.tokenDecimals,
        posterConfig.tokenSymbol,
      )
    : "—";
  const balanceText = !account
    ? "—"
    : posterConfig
      ? formatTokenAmount(
          posterConfig.balance,
          posterConfig.tokenDecimals,
          posterConfig.tokenSymbol,
        )
      : "—";

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 font-sans text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <header className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-4">
          <div>
            <h1 className="text-xl font-semibold">PostApp</h1>
            <p className="text-xs text-zinc-500">
              Посты в Sepolia с доступом по токену
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {account ? (
              <span className="rounded-full bg-zinc-100 px-3 py-1 font-mono text-xs dark:bg-zinc-800">
                {shortenAddress(account)}
              </span>
            ) : (
              <button
                onClick={connect}
                disabled={connecting}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {connecting ? "Подключение..." : "Подключить кошелек"}
              </button>
            )}
            <button
              onClick={() => void refreshAll()}
              disabled={loadingPosts || loadingConfig}
              className="rounded-lg border border-zinc-300 px-4 py-2 text-sm hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
            >
              {loadingPosts || loadingConfig ? "Обновление..." : "Обновить"}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8">
        {(status || error) && (
          <div
            className={`rounded-xl border px-4 py-3 text-sm ${
              error
                ? "border-red-300 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200"
                : "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
            }`}
          >
            {error ?? status}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="flex flex-col gap-6">
            <form
              onSubmit={submitPost}
              className="flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-semibold">Новый пост</h2>
                <span className="text-xs text-zinc-500">
                  Нужно не меньше {thresholdText}
                </span>
              </div>

              <textarea
                value={content}
                onChange={(event) => setContent(event.target.value)}
                placeholder="Текст сообщения"
                rows={3}
                className="w-full resize-y rounded-lg border border-zinc-300 bg-transparent p-3 text-sm outline-none focus:border-blue-500 dark:border-zinc-700"
              />

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <input
                  value={tag}
                  onChange={(event) => setTag(event.target.value)}
                  placeholder="Тег"
                  className="w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-zinc-700 sm:max-w-xs"
                />
                <button
                  type="submit"
                  disabled={posting || !canPost}
                  className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {posting ? "Отправка..." : "Опубликовать"}
                </button>
              </div>

              {!account && (
                <p className="text-xs text-zinc-500">
                  Подключите кошелек, чтобы проверить баланс токена.
                </p>
              )}

              {account && posterConfig && !hasEnoughTokens && (
                <p className="text-xs text-amber-700 dark:text-amber-300">
                  Публикация заблокирована: на балансе {balanceText}, требуется{" "}
                  {thresholdText}.
                </p>
              )}
            </form>

            <section className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-semibold">Посты</h2>
                <label className="flex items-center gap-2 text-sm">
                  <span className="text-zinc-500">Фильтр по тегу:</span>
                  <select
                    value={filter}
                    onChange={(event) => setFilter(event.target.value)}
                    className="rounded-lg border border-zinc-300 bg-transparent px-3 py-1.5 dark:border-zinc-700 dark:bg-zinc-900"
                  >
                    <option value="all">Все</option>
                    {tags.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {loadingPosts && (
                <p className="text-sm text-zinc-500">Загрузка постов...</p>
              )}

              {!loadingPosts && visiblePosts.length === 0 && (
                <p className="rounded-xl border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-500 dark:border-zinc-700">
                  Постов пока нет. Подключите кошелек с достаточным балансом
                  токена и опубликуйте первый пост.
                </p>
              )}

              <div className="flex flex-col gap-3">
                {visiblePosts.map((post) => (
                  <article
                    key={post.id}
                    className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
                  >
                    <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                      <span className="font-mono">
                        {shortenAddress(post.user)}
                      </span>
                      {post.tag && (
                        <span className="rounded-full bg-blue-100 px-2 py-0.5 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                          #{post.tag}
                        </span>
                      )}
                      <a
                        href={`${SEPOLIA_EXPLORER}/tx/${post.txHash}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ml-auto text-blue-600 hover:underline"
                      >
                        транзакция
                      </a>
                    </div>
                    <p className="whitespace-pre-wrap break-words text-sm">
                      {post.content}
                    </p>
                  </article>
                ))}
              </div>
            </section>
          </div>

          <aside className="flex flex-col gap-6">
            <section
              className={`flex flex-col gap-4 rounded-2xl border p-5 shadow-sm ${accessToneClass}`}
            >
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide opacity-70">
                  Доступ к публикации
                </p>
                <h2 className="mt-1 text-lg font-semibold">
                  {accessState.title}
                </h2>
                {accessState.description ? (
                  <p className="mt-1 text-sm opacity-80">
                    {accessState.description}
                  </p>
                ) : null}
              </div>

              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="text-xs opacity-70">Ваш баланс</dt>
                  <dd className="mt-1 font-mono font-medium">{balanceText}</dd>
                </div>
                <div>
                  <dt className="text-xs opacity-70">Порог</dt>
                  <dd className="mt-1 font-mono font-medium">
                    {thresholdText}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-xs opacity-70">Токен</dt>
                  <dd className="mt-1 break-all font-mono text-xs">
                    {posterConfig ? (
                      <a
                        href={`${SEPOLIA_EXPLORER}/address/${posterConfig.tokenAddress}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:underline dark:text-blue-300"
                      >
                        {posterConfig.tokenName} ({posterConfig.tokenSymbol})
                      </a>
                    ) : (
                      "—"
                    )}
                  </dd>
                </div>
              </dl>

              {posterConfig?.tokenError && (
                <p className="rounded-lg bg-white/60 px-3 py-2 text-xs text-amber-800 dark:bg-black/20 dark:text-amber-200">
                  {posterConfig.tokenError}
                </p>
              )}

              {configError && !posterConfig?.tokenError && (
                <p className="rounded-lg bg-white/60 px-3 py-2 text-xs text-red-800 dark:bg-black/20 dark:text-red-200">
                  {configError}
                </p>
              )}

              {posterConfig && (
                <p className="text-xs opacity-70">
                  Владелец контракта:{" "}
                  <span className="font-mono">
                    {shortenAddress(posterConfig.owner)}
                  </span>
                </p>
              )}
            </section>

            {isOwner && posterConfig && (
              <section className="flex flex-col gap-5 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                <div>
                  <h2 className="text-lg font-semibold">
                    Настройки владельца
                  </h2>
                  <p className="mt-1 text-xs text-zinc-500">
                    Изменения отправляются через MetaMask.
                  </p>
                </div>

                <form
                  onSubmit={submitTokenAddress}
                  className="flex flex-col gap-2"
                >
                  <label className="text-xs font-medium text-zinc-500">
                    Адрес ERC-20 токена
                  </label>
                  <input
                    value={newTokenAddress}
                    onChange={(event) =>
                      setNewTokenAddress(event.target.value)
                    }
                    placeholder="0x..."
                    className="w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2 font-mono text-xs outline-none focus:border-blue-500 dark:border-zinc-700"
                  />
                  <button
                    type="submit"
                    disabled={savingConfig}
                    className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
                  >
                    {savingConfig ? "Сохранение..." : "Сохранить адрес"}
                  </button>
                </form>

                <form onSubmit={submitThreshold} className="flex flex-col gap-2">
                  <label className="text-xs font-medium text-zinc-500">
                    Порог баланса, {tokenSymbol}
                  </label>
                  <input
                    value={newThreshold}
                    onChange={(event) => setNewThreshold(event.target.value)}
                    inputMode="decimal"
                    placeholder={`Например, 10`}
                    className="w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2 font-mono text-sm outline-none focus:border-blue-500 dark:border-zinc-700"
                  />
                  <p className="text-xs text-zinc-500">
                    Текущий токен использует {tokenDecimals} знаков после
                    запятой.
                  </p>
                  <button
                    type="submit"
                    disabled={savingConfig}
                    className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
                  >
                    {savingConfig ? "Сохранение..." : "Сохранить порог"}
                  </button>
                </form>
              </section>
            )}
          </aside>
        </div>

        <footer className="mt-auto flex flex-wrap items-center justify-center gap-x-4 gap-y-2 pt-6 text-center text-xs text-zinc-500">
          <a
            href={`${SEPOLIA_EXPLORER}/address/${POSTER_ADDRESS}`}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:underline"
          >
            Контракт Poster {shortenAddress(POSTER_ADDRESS)}
          </a>
          {posterConfig && posterConfig.tokenAddress !== ZERO_ADDRESS && (
            <a
              href={`${SEPOLIA_EXPLORER}/address/${posterConfig.tokenAddress}`}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:underline"
            >
              Токен {posterConfig.tokenSymbol}{" "}
              {shortenAddress(posterConfig.tokenAddress)}
            </a>
          )}
        </footer>
      </main>
    </div>
  );
}
