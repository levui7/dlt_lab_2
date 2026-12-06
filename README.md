# TokenApp — лабораторная работа № 3

ERC-20 токен `SofyaCoin` в тестовой сети Sepolia и веб-интерфейс на Next.js для просмотра баланса, перевода токенов, чеканки и добавления токена в MetaMask.

## Структура репозитория

```text
dlt_lab2/
├── token-contract/   # Hardhat 3: контракт Token, тесты, деплой, .env
├── token-ui/         # Next.js 16 + React 19 + web3.js: веб-интерфейс
└── README.md
```

## Требования

- Node.js 22 или новее, npm.
- Браузер с расширением MetaMask.
- Немного тестовых ETH в сети Sepolia для оплаты газа.
- Доступ в интернет для работы с RPC Sepolia.

## Запуск веб-интерфейса

```powershell
cd C:\Users\Sofya\Desktop\dlt_lab2\token-ui
npm install
npm run dev
```

Откройте **http://localhost:3000**.

Терминал с `npm run dev` должен оставаться открытым. Остановить сервер: `Ctrl + C`.

Если порт `3000` занят, Next.js покажет другой адрес в строке `Local` — откройте его.

### Проверка интерфейса

```powershell
npm run lint
npm run build
```

Production-запуск после сборки:

```powershell
npm start
```

## Возможности интерфейса

- Подключение MetaMask и переключение на Sepolia.
- Показ баланса подключенного пользователя.
- Отправка токенов через `transfer(to, amount)` с учетом `decimals`.
- Чеканка токенов через `mint(account, amount)` только для владельца.
- Добавление токена в кошелек через EIP-747 `wallet_watchAsset`.
- Ссылки на транзакции и контракт в Etherscan.

## Как проверить в браузере

1. Откройте http://localhost:3000.
2. Нажмите «Подключить кошелек» и подтвердите подключение в MetaMask.
3. Убедитесь, что выбрана сеть Sepolia.
4. Проверьте баланс в блоке «Ваш баланс».
5. Для перевода укажите адрес получателя и количество токенов, затем подтвердите транзакцию.
6. Для чеканки подключите аккаунт владельца — только у него появится форма `mint`.
7. Нажмите «Добавить SC в MetaMask» для проверки `wallet_watchAsset`.

## Контракт

- Сеть: **Sepolia** (`chainId 11155111`).
- Адрес: `0x3Eb8ACc7F378cd381baD682489B7B810b176a4ee`.
- Владелец: `0x9637811Bd7DE9f3BB74e532Bb2Ad0B38e21F7C4C`.
- Токен: `SofyaCoin` / `SC`, decimals `18`, totalSupply `10000`.
- Etherscan: https://sepolia.etherscan.io/address/0x3Eb8ACc7F378cd381baD682489B7B810b176a4ee
- Токен в Etherscan: https://sepolia.etherscan.io/token/0x3Eb8ACc7F378cd381baD682489B7B810b176a4ee

## Команды для контракта

```powershell
cd C:\Users\Sofya\Desktop\dlt_lab2\token-contract
npm install
npx hardhat test
```

Ожидаемый результат: `2 passing`.

### Деплой в Sepolia

Создайте `token-contract/.env` на основе `.env.example` и заполните переменные:

```text
SEPOLIA_RPC_URL=https://ethereum-sepolia-rpc.publicnode.com
SEPOLIA_PRIVATE_KEY=0x...
ETHERSCAN_API_KEY=...
```

Затем выполните:

```powershell
npx hardhat ignition deploy ignition/modules/Token-deploy.ts --network sepolia
```

### Проверка деплоя и верификация

```powershell
npx hardhat ignition status chain-11155111 --network sepolia
npx hardhat ignition verify chain-11155111 --network sepolia
```

Для `ignition verify` обязательно указывать `--network sepolia`, иначе Hardhat проверяет default-сеть `31337`.

Файл `token-contract/.env` содержит приватный ключ и API-ключ Etherscan и **не должен попадать в git** (он уже добавлен в `.gitignore`).

## Возможные проблемы

- `ERR_CONNECTION_REFUSED` — dev-сервер не запущен. Выполните `npm run dev` в папке `token-ui`.
- `Missing script: "dev"` — команда запущена не в той папке. Перейдите в `C:\Users\Sofya\Desktop\dlt_lab2\token-ui`.
- Порт `3000` занят — используйте адрес из строки `Local` в выводе Next.js.
- Форма `mint` не отображается — подключенный аккаунт не является владельцем контракта.
- Ошибка `-32002` в MetaMask — уже есть незавершенный запрос. Откройте расширение, подтвердите или отклоните его.

## Технологии

- Solidity `0.8.34`, Hardhat 3, Hardhat Ignition, viem (тесты).
- Next.js 16 (App Router), React 19, Tailwind CSS 4, web3.js 4.
