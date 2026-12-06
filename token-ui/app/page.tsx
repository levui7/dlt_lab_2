"use client";

import type { FormEvent } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Web3 from "web3";

const CONTRACT_ADDRESS = "0x3Eb8ACc7F378cd381baD682489B7B810b176a4ee";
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

const ABI = [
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
    name: "totalSupply",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "balanceOf",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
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
    name: "transfer",
    stateMutability: "nonpayable",
    inputs: [
      { name: "to", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    type: "function",
    name: "mint",
    stateMutability: "nonpayable",
    inputs: [
      { name: "account", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [],
  },
] as const;

const TRANSFER_FUNCTION = {
  name: "transfer",
  type: "function",
  inputs: [
    { name: "to", type: "address" },
    { name: "amount", type: "uint256" },
  ],
} as const;

const MINT_FUNCTION = {
  name: "mint",
  type: "function",
  inputs: [
    { name: "account", type: "address" },
    { name: "amount", type: "uint256" },
  ],
} as const;

type TokenInfo = {
  name: string;
  symbol: string;
  decimals: number;
  totalSupply: bigint;
  balance: bigint;
  owner: string;
};

type EthereumProvider = {
  request: (args: { method: string; params?: unknown }) => Promise<unknown>;
  on?: (event: string, listener: (payload: unknown) => void) => void;
  removeListener?: (
    event: string,
    listener: (payload: unknown) => void,
  ) => void;
  isMetaMask?: boolean;
  isRabby?: boolean;
  isTrust?: boolean;
  isCoinbaseWallet?: boolean;
  isBraveWallet?: boolean;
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

function shortenHash(hash: string) {
  if (!hash) return "";
  return `${hash.slice(0, 10)}...${hash.slice(-8)}`;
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

function supportsWatchAsset(provider?: EthereumProvider) {
  return Boolean(
    provider &&
      (provider.isMetaMask ||
        provider.isRabby ||
        provider.isTrust ||
        provider.isCoinbaseWallet ||
        provider.isBraveWallet),
  );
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

export default function Home() {
  const web3 = useMemo(() => new Web3(SEPOLIA_RPC_URL), []);
  const contract = useMemo(
    () => new web3.eth.Contract(ABI, CONTRACT_ADDRESS),
    [web3],
  );

  const [account, setAccount] = useState<string | null>(null);
  const [token, setToken] = useState<TokenInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [transferring, setTransferring] = useState(false);
  const [minting, setMinting] = useState(false);
  const [walletSupportsWatchAsset, setWalletSupportsWatchAsset] =
    useState(false);

  const [recipient, setRecipient] = useState("");
  const [transferAmount, setTransferAmount] = useState("");
  const [mintRecipient, setMintRecipient] = useState("");
  const [mintAmount, setMintAmount] = useState("");

  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastTx, setLastTx] = useState<string | null>(null);

  const walletRequestRef = useRef<Promise<string> | null>(null);
  const accountRef = useRef<string | null>(null);

  useEffect(() => {
    accountRef.current = account;
  }, [account]);

  const loadToken = useCallback(
    async (address: string | null) => {
      try {
        const [name, symbol, decimalsRaw, totalSupplyRaw, owner] =
          await Promise.all([
            contract.methods.name().call(),
            contract.methods.symbol().call(),
            contract.methods.decimals().call(),
            contract.methods.totalSupply().call(),
            contract.methods.owner().call(),
          ]);

        const decimals = Number(decimalsRaw);
        const balance = address
          ? toBigInt(await contract.methods.balanceOf(address).call())
          : 0n;

        setToken({
          name: String(name),
          symbol: String(symbol),
          decimals,
          totalSupply: toBigInt(totalSupplyRaw),
          balance,
          owner: String(owner),
        });
        setError(null);
      } catch (err) {
        setError(
          getErrorMessage(err, "Не удалось загрузить данные токена из Sepolia"),
        );
      } finally {
        setLoading(false);
      }
    },
    [contract],
  );

  useEffect(() => {
    let active = true;
    const ethereum = window.ethereum;

    const init = async () => {
      if (!ethereum) {
        if (active) await loadToken(null);
        return;
      }

      try {
        const accounts = (await ethereum.request({
          method: "eth_accounts",
        })) as string[];
        const next = accounts?.[0] ?? null;

        if (!active) return;
        setWalletSupportsWatchAsset(supportsWatchAsset(ethereum));
        setAccount(next);
        await loadToken(next);
      } catch (err) {
        if (!active) return;
        await loadToken(null);
        setError(getErrorMessage(err, "Не удалось получить аккаунт MetaMask"));
      }
    };

    void init();

    if (!ethereum?.on) {
      return () => {
        active = false;
      };
    }

    const handleAccountsChanged = (accounts: unknown) => {
      const next =
        Array.isArray(accounts) && typeof accounts[0] === "string"
          ? accounts[0]
          : null;

      setAccount(next);
      void loadToken(next);
    };

    const handleChainChanged = () => {
      void loadToken(accountRef.current);
    };

    ethereum.on("accountsChanged", handleAccountsChanged);
    ethereum.on("chainChanged", handleChainChanged);

    return () => {
      active = false;
      ethereum.removeListener?.("accountsChanged", handleAccountsChanged);
      ethereum.removeListener?.("chainChanged", handleChainChanged);
    };
  }, [loadToken]);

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
      setWalletSupportsWatchAsset(supportsWatchAsset(window.ethereum));
      await loadToken(from);
    } catch (err) {
      setError(getErrorMessage(err, "Не удалось подключить кошелек"));
    } finally {
      setConnecting(false);
    }
  };

  const refresh = async () => {
    setError(null);
    setStatus(null);
    setLastTx(null);
    await loadToken(account);
  };

  const submitTransfer = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setStatus(null);
    setLastTx(null);

    if (!account) {
      setError("Сначала подключите кошелек.");
      return;
    }

    if (!token) {
      setError("Данные токена еще не загружены.");
      return;
    }

    if (!web3.utils.isAddress(recipient.trim())) {
      setError("Введите корректный адрес получателя.");
      return;
    }

    let amountUnits: bigint;

    try {
      amountUnits = parseUnits(transferAmount, token.decimals);
    } catch (err) {
      setError(getErrorMessage(err, "Некорректная сумма перевода"));
      return;
    }

    if (amountUnits <= 0n) {
      setError("Сумма перевода должна быть больше нуля.");
      return;
    }

    if (amountUnits > token.balance) {
      setError("На балансе недостаточно токенов.");
      return;
    }

    setTransferring(true);

    try {
      const from = await ensureWallet();
      setAccount(from);

      const data = web3.eth.abi.encodeFunctionCall(TRANSFER_FUNCTION, [
        recipient.trim(),
        amountUnits.toString(),
      ]);

      const txHash = (await window.ethereum?.request({
        method: "eth_sendTransaction",
        params: [{ from, to: CONTRACT_ADDRESS, data }],
      })) as string;

      setLastTx(txHash);
      setStatus("Транзакция transfer отправлена. Ожидание подтверждения...");

      const receipt = await waitForReceipt(web3, txHash);
      if (!receipt.status) {
        throw new Error("Транзакция transfer завершилась с ошибкой.");
      }

      setStatus(
        `Перевод выполнен: ${formatUnits(amountUnits, token.decimals)} ${
          token.symbol
        }.`,
      );
      setRecipient("");
      setTransferAmount("");
      await loadToken(from);
    } catch (err) {
      setError(getErrorMessage(err, "Не удалось отправить токены"));
    } finally {
      setTransferring(false);
    }
  };

  const submitMint = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setStatus(null);
    setLastTx(null);

    if (!account) {
      setError("Сначала подключите кошелек.");
      return;
    }

    if (!token) {
      setError("Данные токена еще не загружены.");
      return;
    }

    if (account.toLowerCase() !== token.owner.toLowerCase()) {
      setError("Чеканка доступна только владельцу контракта.");
      return;
    }

    if (!web3.utils.isAddress(mintRecipient.trim())) {
      setError("Введите корректный адрес получателя.");
      return;
    }

    let amountUnits: bigint;

    try {
      amountUnits = parseUnits(mintAmount, token.decimals);
    } catch (err) {
      setError(getErrorMessage(err, "Некорректная сумма чеканки"));
      return;
    }

    if (amountUnits <= 0n) {
      setError("Сумма чеканки должна быть больше нуля.");
      return;
    }

    setMinting(true);

    try {
      const from = await ensureWallet();
      setAccount(from);

      const data = web3.eth.abi.encodeFunctionCall(MINT_FUNCTION, [
        mintRecipient.trim(),
        amountUnits.toString(),
      ]);

      const txHash = (await window.ethereum?.request({
        method: "eth_sendTransaction",
        params: [{ from, to: CONTRACT_ADDRESS, data }],
      })) as string;

      setLastTx(txHash);
      setStatus("Транзакция mint отправлена. Ожидание подтверждения...");

      const receipt = await waitForReceipt(web3, txHash);
      if (!receipt.status) {
        throw new Error("Транзакция mint завершилась с ошибкой.");
      }

      setStatus(
        `Выпущено ${formatUnits(amountUnits, token.decimals)} ${token.symbol}.`,
      );
      setMintRecipient("");
      setMintAmount("");
      await loadToken(from);
    } catch (err) {
      setError(getErrorMessage(err, "Не удалось выпустить токены"));
    } finally {
      setMinting(false);
    }
  };

  const addTokenToWallet = async () => {
    setError(null);
    setStatus(null);

    if (!token) {
      setError("Данные токена еще не загружены.");
      return;
    }

    const ethereum = window.ethereum;
    if (!ethereum) {
      setError("Кошелек не найден.");
      return;
    }

    try {
      const added = (await ethereum.request({
        method: "wallet_watchAsset",
        params: {
          type: "ERC20",
          options: {
            address: CONTRACT_ADDRESS,
            symbol: token.symbol,
            decimals: token.decimals,
          },
        },
      })) as boolean;

      setStatus(
        added
          ? `Токен ${token.symbol} добавлен в кошелек.`
          : "Добавление токена отменено.",
      );
    } catch (err) {
      setError(
        getErrorMessage(err, "Не удалось добавить токен в кошелек через EIP-747"),
      );
    }
  };

  const isOwner = Boolean(
    account && token && account.toLowerCase() === token.owner.toLowerCase(),
  );
  const formattedBalance =
    account && token ? formatUnits(token.balance, token.decimals) : null;
  const formattedTotalSupply = token
    ? formatUnits(token.totalSupply, token.decimals)
    : "—";

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 font-sans text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <header className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-4">
          <div>
            <h1 className="text-xl font-semibold">TokenApp</h1>
            <p className="text-xs text-zinc-500">ERC-20 в сети Sepolia</p>
          </div>
          <div className="flex items-center gap-3">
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
              onClick={() => void refresh()}
              className="rounded-lg border border-zinc-300 px-4 py-2 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
            >
              Обновить
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8">
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
          >
            {error}
          </div>
        )}

        {status && (
          <div
            role="status"
            className="flex flex-wrap items-center gap-3 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700 dark:border-green-900 dark:bg-green-950 dark:text-green-300"
          >
            <span>{status}</span>
            {lastTx && (
              <a
                href={`${SEPOLIA_EXPLORER}/tx/${lastTx}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono underline underline-offset-2"
              >
                {shortenHash(lastTx)}
              </a>
            )}
          </div>
        )}

        <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
                Токен
              </p>
              <h2 className="mt-1 text-2xl font-semibold">
                {token ? `${token.name} (${token.symbol})` : "Загрузка..."}
              </h2>
            </div>
            {isOwner && (
              <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                Вы владелец
              </span>
            )}
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl bg-zinc-50 p-4 dark:bg-zinc-950">
              <p className="text-xs text-zinc-500">Ваш баланс</p>
              <p className="mt-1 break-all text-lg font-semibold">
                {formattedBalance !== null
                  ? `${formattedBalance} ${token?.symbol ?? ""}`
                  : account
                    ? "—"
                    : "Подключите кошелек"}
              </p>
            </div>
            <div className="rounded-xl bg-zinc-50 p-4 dark:bg-zinc-950">
              <p className="text-xs text-zinc-500">Всего выпущено</p>
              <p className="mt-1 break-all text-lg font-semibold">
                {formattedTotalSupply} {token?.symbol ?? ""}
              </p>
            </div>
            <div className="rounded-xl bg-zinc-50 p-4 dark:bg-zinc-950">
              <p className="text-xs text-zinc-500">Decimals</p>
              <p className="mt-1 text-lg font-semibold">
                {token?.decimals ?? "—"}
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-zinc-500">
            <span>
              Владелец:{" "}
              <span className="font-mono">
                {token ? shortenAddress(token.owner) : "—"}
              </span>
            </span>
            <a
              href={`${SEPOLIA_EXPLORER}/address/${CONTRACT_ADDRESS}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-600 hover:underline"
            >
              Контракт в Etherscan
            </a>
            {loading && <span>Обновление данных...</span>}
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <form
            onSubmit={submitTransfer}
            className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div>
              <h2 className="text-lg font-semibold">Отправить токены</h2>
              <p className="text-xs text-zinc-500">
                Вызывает transfer(to, amount) с учетом decimals.
              </p>
            </div>

            <label className="flex flex-col gap-1 text-sm">
              <span className="text-zinc-500">Адрес получателя</span>
              <input
                value={recipient}
                onChange={(event) => setRecipient(event.target.value)}
                placeholder="0x..."
                className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 font-mono text-sm outline-none focus:border-blue-500 dark:border-zinc-700"
              />
            </label>

            <label className="flex flex-col gap-1 text-sm">
              <span className="text-zinc-500">
                Количество ({token?.symbol ?? "токенов"})
              </span>
              <input
                value={transferAmount}
                onChange={(event) => setTransferAmount(event.target.value)}
                inputMode="decimal"
                placeholder="0.0"
                className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-zinc-700"
              />
            </label>

            <button
              type="submit"
              disabled={transferring || !account || !token}
              className="mt-1 rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {transferring ? "Отправка..." : "Отправить"}
            </button>
          </form>

          {isOwner ? (
            <form
              onSubmit={submitMint}
              className="flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm dark:border-emerald-900 dark:bg-zinc-900"
            >
              <div>
                <h2 className="text-lg font-semibold">Чеканить токены</h2>
                <p className="text-xs text-zinc-500">
                  Вызывает mint(account, amount). Доступно только владельцу.
                </p>
              </div>

              <label className="flex flex-col gap-1 text-sm">
                <span className="text-zinc-500">Адрес получателя</span>
                <input
                  value={mintRecipient}
                  onChange={(event) => setMintRecipient(event.target.value)}
                  placeholder="0x..."
                  className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 font-mono text-sm outline-none focus:border-emerald-500 dark:border-zinc-700"
                />
              </label>

              <label className="flex flex-col gap-1 text-sm">
                <span className="text-zinc-500">
                  Количество ({token?.symbol ?? "токенов"})
                </span>
                <input
                  value={mintAmount}
                  onChange={(event) => setMintAmount(event.target.value)}
                  inputMode="decimal"
                  placeholder="0.0"
                  className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 text-sm outline-none focus:border-emerald-500 dark:border-zinc-700"
                />
              </label>

              <button
                type="submit"
                disabled={minting || !account || !token}
                className="mt-1 rounded-lg bg-emerald-600 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {minting ? "Чеканка..." : "Чеканить"}
              </button>
            </form>
          ) : (
            <section className="flex flex-col justify-center rounded-2xl border border-dashed border-zinc-300 bg-white p-5 text-center shadow-sm dark:border-zinc-700 dark:bg-zinc-900">
              <h2 className="text-lg font-semibold">Чеканить токены</h2>
              <p className="mt-2 text-sm text-zinc-500">
                {account
                  ? "Доступно только владельцу контракта."
                  : "Подключите кошелек, чтобы проверить права владельца."}
              </p>
            </section>
          )}
        </div>

        {walletSupportsWatchAsset && account && token && (
          <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <h2 className="text-lg font-semibold">Добавить токен в кошелек</h2>
            <p className="mt-1 text-sm text-zinc-500">
              Кошелек поддерживает EIP-747. Кнопка вызывает wallet_watchAsset,
              чтобы добавить {token.symbol} в список токенов.
            </p>
            <button
              onClick={() => void addTokenToWallet()}
              className="mt-3 rounded-lg border border-zinc-300 px-5 py-2 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
            >
              Добавить {token.symbol} в MetaMask
            </button>
          </section>
        )}

        <footer className="mt-auto pt-6 text-center text-xs text-zinc-500">
          <a
            href={`${SEPOLIA_EXPLORER}/address/${CONTRACT_ADDRESS}`}
            target="_blank"
            rel="noopener noreferrer"
            className="break-all hover:underline"
          >
            Контракт {CONTRACT_ADDRESS}
          </a>
        </footer>
      </main>
    </div>
  );
}
