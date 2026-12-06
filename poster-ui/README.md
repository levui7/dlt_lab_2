# PostApp — веб-интерфейс (лабораторная работа № 4)

Клиентская часть лабораторной работы № 4: приложение на Next.js с token-gating для публикации, просмотра и фильтрации постов в сети Sepolia через смарт-контракт `Poster`.

## Запуск

```powershell
cd C:\Users\Sofya\Desktop\dlt_lab2\poster-ui
npm install
npm run dev
```

Откройте **http://localhost:3000**. Остановить сервер: `Ctrl + C`.

## Сборка и проверка

```powershell
npm run build
npm start
```

```powershell
npx tsc --noEmit
npm run lint
```

## Возможности

- Подключение MetaMask и переключение на сеть Sepolia.
- Чтение `tokenAddress`, `threshold` и `owner` из контракта `Poster`.
- Проверка баланса ERC-20 токена по адресу из `Poster.tokenAddress`.
- Блокировка публикации при балансе меньше порога и показ количества недостающих токенов.
- Публикация поста: текст + тег (вызов `post`).
- Просмотр постов: текст, тег, адрес автора и ссылка на транзакцию.
- Фильтрация постов по тегу.
- Панель владельца для `setTokenAddress` и `setThreshold`.
- Понятные сообщения об ошибках MetaMask (`-32002`, `4001`, `4902`).

## Настройки

Основные константы находятся в `app/page.tsx`:

- `POSTER_ADDRESS` — адрес контракта `Poster`: `0x800Eea32ecE78Af837f7298C69307C6fFBDf078B`;
- `DEPLOY_BLOCK` — блок деплоя `Poster`, с которого читаются события `NewPost`: `12283997`;
- `SEPOLIA_RPC_URL` — RPC-узел для чтения блокчейна;
- `SEPOLIA_CHAIN_ID_HEX` — chainId Sepolia.

Адрес токена и порог в интерфейсе не захардкожены: они читаются из `Poster` при загрузке страницы.

## Требования

- Браузер с расширением MetaMask.
- Немного тестовых ETH в сети Sepolia для оплаты газа.
- Не менее 10 SC для публикации поста.
- Доступ в интернет для обращения к RPC-узлу.

## Технологии

- Next.js 16 (App Router)
- React 19
- Tailwind CSS 4
- web3.js 4
