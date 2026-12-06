# TokenApp — веб-интерфейс

Клиентская часть лабораторной работы № 3: приложение на Next.js для работы с ERC-20 токеном `SofyaCoin` в сети Sepolia.

## Запуск

```powershell
cd C:\Users\Sofya\Desktop\dlt_lab2\token-ui
npm install
npm run dev
```

Откройте **http://localhost:3000**.

Терминал с `npm run dev` должен оставаться открытым. Остановить сервер: `Ctrl + C`.

Если порт `3000` занят, Next.js покажет другой адрес в строке `Local` — откройте его.

## Проверка

```powershell
npm run lint
npm run build
```

Production-запуск после сборки:

```powershell
npm start
```

## Возможности

- Подключение MetaMask и переключение на сеть Sepolia.
- Показ баланса подключенного пользователя.
- Отправка токенов через `transfer(to, amount)` с учетом `decimals`.
- Чеканка токенов через `mint(account, amount)` только для владельца контракта.
- Добавление токена в кошелек через EIP-747 `wallet_watchAsset`.
- Ссылки на транзакции и контракт в Etherscan.

## Контракт

- Сеть: **Sepolia** (`chainId 11155111`).
- Адрес: `0x3Eb8ACc7F378cd381baD682489B7B810b176a4ee`.
- Владелец: `0x9637811Bd7DE9f3BB74e532Bb2Ad0B38e21F7C4C`.
- Etherscan: https://sepolia.etherscan.io/address/0x3Eb8ACc7F378cd381baD682489B7B810b176a4ee
- Токен в Etherscan: https://sepolia.etherscan.io/token/0x3Eb8ACc7F378cd381baD682489B7B810b176a4ee

Основные константы находятся в `app/page.tsx`:

- `CONTRACT_ADDRESS` — адрес контракта `Token`;
- `SEPOLIA_RPC_URL` — RPC-узел для чтения блокчейна.

## Как проверить в браузере

1. Откройте http://localhost:3000.
2. Нажмите «Подключить кошелек» и подтвердите подключение в MetaMask.
3. Убедитесь, что выбрана сеть Sepolia.
4. Проверьте, что в блоке «Ваш баланс» отображается баланс токена.
5. Для перевода укажите адрес получателя и количество токенов, затем подтвердите транзакцию.
6. Для чеканки подключите аккаунт владельца — только у него появится форма `mint`.
7. Нажмите «Добавить SC в MetaMask» для проверки `wallet_watchAsset`.

## Возможные проблемы

- `ERR_CONNECTION_REFUSED` — dev-сервер не запущен. Выполните `npm run dev` в папке `token-ui`.
- `Missing script: "dev"` — команда запущена не в той папке. Перейдите в `C:\Users\Sofya\Desktop\dlt_lab2\token-ui`.
- Порт `3000` занят — используйте адрес из строки `Local` в выводе Next.js.
- Форма `mint` не отображается — подключенный аккаунт не является владельцем контракта.

## Требования

- Node.js 22 или новее, npm.
- Браузер с расширением MetaMask.
- Немного тестовых ETH в сети Sepolia для оплаты газа.
- Доступ в интернет для обращения к RPC-узлу.

## Технологии

- Next.js 16 (App Router)
- React 19
- Tailwind CSS 4
- web3.js 4
