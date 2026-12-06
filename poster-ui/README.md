# PostApp — веб-интерфейс

Клиентская часть лабораторной работы № 2: приложение на Next.js для публикации, просмотра и фильтрации постов в сети Sepolia через смарт-контракт `Poster`.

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
- Публикация поста: текст + тег (вызов функции `post`).
- Просмотр постов: текст, тег, адрес автора и ссылка на транзакцию.
- Фильтрация постов по тегу.
- Понятные сообщения об ошибках MetaMask (`-32002`, `4001`, `4902`).

## Настройки

Основные константы находятся в `app/page.tsx`:

- `CONTRACT_ADDRESS` — адрес контракта `Poster`;
- `DEPLOY_BLOCK` — блок деплоя, с которого читаются события `NewPost`;
- `SEPOLIA_RPC_URL` — RPC-узел для чтения блокчейна.

## Требования

- Браузер с расширением MetaMask.
- Немного тестовых ETH в сети Sepolia для оплаты газа.
- Доступ в интернет для обращения к RPC-узлу.

## Технологии

- Next.js 16 (App Router)
- React 19
- Tailwind CSS 4
- web3.js 4
