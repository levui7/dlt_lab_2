"use client";

import type { FormEvent } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { EventLog } from "web3";
import Web3 from "web3";

const CONTRACT_ADDRESS = "0xE399f8eD486b0f3791909Ea7c155cEE1B621bca3";
const DEPLOY_BLOCK = 12281986;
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
] as const;

const POST_FUNCTION = {
  name: "post",
  type: "function",
  inputs: [
    { name: "content", type: "string" },
    { name: "tag", type: "string" },
  ],
} as const;

type Post = {
  id: string;
  user: string;
  content: string;
  tag: string;
  txHash: string;
  blockNumber: number;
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
      return "Запрос уже отправлен. Откройте MetaMask и подтвердите подключение, затем попробуйте снова.";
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

async function fetchPosts(web3: Web3): Promise<Post[]> {
  const contract = new web3.eth.Contract(ABI, CONTRACT_ADDRESS);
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
  const [account, setAccount] = useState<string | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [content, setContent] = useState("");
  const [tag, setTag] = useState("");
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const walletRequestRef = useRef<Promise<string> | null>(null);

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const items = await fetchPosts(web3);
        if (!active) return;
        setPosts(items);
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Не удалось загрузить посты из блокчейна",
        );
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [web3]);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const items = await fetchPosts(web3);
      setPosts(items);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Не удалось загрузить посты из блокчейна",
      );
    } finally {
      setLoading(false);
    }
  }, [web3]);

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
      void refresh();
    };

    ethereum.on("accountsChanged", handleAccountsChanged);
    ethereum.on("chainChanged", handleChainChanged);

    return () => {
      ethereum.removeListener?.("accountsChanged", handleAccountsChanged);
      ethereum.removeListener?.("chainChanged", handleChainChanged);
    };
  }, [refresh]);

  const ensureWallet = () => {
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
  };

  const connect = async () => {
    setError(null);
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

  const submitPost = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setStatus(null);

    if (!content.trim() || !tag.trim()) {
      setError("Заполните текст поста и тег.");
      return;
    }

    setPosting(true);
    try {
      const from = await ensureWallet();
      setAccount(from);

      const data = web3.eth.abi.encodeFunctionCall(POST_FUNCTION, [
        content.trim(),
        tag.trim(),
      ]);

      const txHash = (await window.ethereum?.request({
        method: "eth_sendTransaction",
        params: [{ from, to: CONTRACT_ADDRESS, data }],
      })) as string;

      setStatus("Транзакция отправлена, ожидание подтверждения");
      await waitForReceipt(web3, txHash);
      setContent("");
      setTag("");
      setStatus("Пост опубликован.");
      await refresh();
    } catch (err) {
      setError(getErrorMessage(err, "Не удалось опубликовать пост"));
    } finally {
      setPosting(false);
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

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 font-sans text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <header className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-4 px-4 py-4">
          <div>
            <h1 className="text-xl font-semibold">PostApp</h1>
            <p className="text-xs text-zinc-500">Посты в сети Sepolia</p>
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
                Подключить кошелек
              </button>
            )}
            <button
              onClick={() => void refresh()}
              className="rounded-lg border border-zinc-300 px-4 py-2 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
            >
              Обновить страницу
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
        <form
          onSubmit={submitPost}
          className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
        >
          <h2 className="text-lg font-semibold">Новый пост</h2>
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
              disabled={posting}
              className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {posting ? "Отправка" : "Опубликовать"}
            </button>
          </div>
          {status && <p className="text-sm text-green-600">{status}</p>}
          {error && <p className="text-sm text-red-600">{error}</p>}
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

          {loading && (
            <p className="text-sm text-zinc-500">Загрузка постов</p>
          )}

          {!loading && visiblePosts.length === 0 && (
            <p className="rounded-xl border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-500 dark:border-zinc-700">
              Постов пока нет. Подключите кошелек и опубликуйте первый пост.
            </p>
          )}

          <div className="flex flex-col gap-3">
            {visiblePosts.map((post) => (
              <article
                key={post.id}
                className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                  <span className="font-mono">{shortenAddress(post.user)}</span>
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

        <footer className="mt-auto pt-6 text-center text-xs text-zinc-500">
          <a
            href={`${SEPOLIA_EXPLORER}/address/${CONTRACT_ADDRESS}`}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:underline"
          >
            Контракт {CONTRACT_ADDRESS}
          </a>
        </footer>
      </main>
    </div>
  );
}
