# Poster dApp — Лабораторная работа 2

Гостевая книга на блокчейне: смарт-контракт `Poster` в сети Sepolia и веб-интерфейс на Next.js для публикации и просмотра постов.

## Что умеет приложение

- Подключение кошелька MetaMask и переключение на сеть Sepolia.
- Публикация поста: текст + тег (вызов функции `post` контракта).
- Просмотр всех постов: текст, тег и адрес автора.
- Фильтрация постов по тегу.
- Ссылки на транзакции и контракт в Etherscan.

## Структура репозитория

```
dlt_lab2/
├── poster-contract/   # Hardhat 3: контракт Poster, тесты, деплой, .env
├── poster-ui/         # Next.js 16 + React 19 + web3.js: пользовательский интерфейс
├── logs/              # журналы выполнения команд (не обязательны для работы)
└── README.md
```

## Требования

- Node.js 22 или новее, npm.
- Браузер с расширением MetaMask.
- Немного тестовых ETH в сети Sepolia (для публикации постов).

## Быстрый запуск интерфейса (локально, через localhost)

```powershell
cd C:\Users\Sofya\Desktop\dlt_lab2\poster-ui
npm install
npm run dev
```

Откройте в браузере: **http://localhost:3000**

> Приложение запускается локально и не требует хостинга. Первый `npm install` требует интернет.
> Для чтения/записи в блокчейн Sepolia тоже нужен интернет (RPC-узел), поэтому «полностью офлайн» работать будут только загрузка страницы и интерфейс, но не сами посты.

Остановить сервер: `Ctrl + C` в терминале.

Production-сборка (опционально):

```powershell
npm run build
npm start
```

## Как пользоваться

1. Откройте http://localhost:3000.
2. Нажмите **Connect** и подтвердите подключение в MetaMask.
3. Если кошелёк в другой сети, приложение попросит переключиться на **Sepolia** (chainId `11155111`).
4. Введите текст поста и тег (например, `hello`) и нажмите **Опубликовать**.
5. Подтвердите транзакцию в MetaMask и дождитесь сообщения «Пост опубликован».
6. Посты отображаются в списке: текст, тег, адрес автора и ссылка на транзакцию.
7. Чтобы отфильтровать посты, выберите тег в списке **Фильтр по тегу**.

## Данные контракта

- Сеть: **Sepolia** (chainId `11155111`)
- Адрес контракта: `0xE399f8eD486b0f3791909Ea7c155cEE1B621bca3`
- Верифицирован в Etherscan: https://sepolia.etherscan.io/address/0xE399f8eD486b0f3791909Ea7c155cEE1B621bca3#code
- RPC для чтения: `https://ethereum-sepolia-rpc.publicnode.com`

## Часть со смарт-контрактом

```powershell
cd C:\Users\Sofya\Desktop\dlt_lab2\poster-contract
npm install
npx hardhat test
```

Ожидаемый результат: `6 passing` (Solidity- и TS-тесты, включая `Poster → post ok`).

Деплой и верификация (нужен заполненный `.env`, см. `.env.example`):

```powershell
npx hardhat ignition deploy --network sepolia ignition/modules/Poster-deploy.ts
npx hardhat verify etherscan --network sepolia <АДРЕС_КОНТРАКТА>
```

Файл `poster-contract/.env` содержит приватный ключ и API-ключ Etherscan и **не должен попадать в git** (он уже в `.gitignore`).

## Технологии

- Solidity `0.8.34`, Hardhat 3, Hardhat Ignition, viem (тесты).
- Next.js 16 (App Router), React 19, Tailwind CSS 4, web3.js 4.

## Примечание про теги

В контракте тег объявлен как `string indexed`, поэтому в событии `NewPost` хранится только `keccak256(tag)`. Интерфейс восстанавливает исходный текст тега из входных данных транзакции (`post(content, tag)`), чтобы показывать и фильтровать посты по читаемому тегу.
