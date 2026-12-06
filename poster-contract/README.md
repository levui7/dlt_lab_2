# Контракт Poster (Hardhat 3)

Смарт-контракт `Poster` для лабораторной работы № 2: публикация постов с тегами в сети Sepolia и эмиссия события `NewPost`.

## Структура проекта

```
contracts/    Solidity-контракты и их unit-тесты (*.t.sol)
test/         интеграционные тесты на TypeScript
ignition/     модули деплоя Hardhat Ignition
hardhat.config.ts
```

## Установка

```powershell
cd C:\Users\Sofya\Desktop\dlt_lab2\poster-contract
npm install
```

## Тесты

Запуск всех тестов:

```powershell
npx hardhat test
```

Ожидаемый результат: `6 passing` (Solidity- и TS-тесты, включая `Poster → post ok`).

Отдельно можно запустить Solidity- или TypeScript-тесты:

```powershell
npx hardhat test solidity
npx hardhat test nodejs
```

## Переменные окружения

Создайте файл `.env` на основе `.env.example`:

```
SEPOLIA_RPC_URL=https://ethereum-sepolia-rpc.publicnode.com
SEPOLIA_PRIVATE_KEY=0x...
ETHERSCAN_API_KEY=...
```

`SEPOLIA_PRIVATE_KEY` — приватный ключ аккаунта с тестовыми ETH в Sepolia. `ETHERSCAN_API_KEY` нужен для верификации контракта. Файл `.env` не должен попадать в git (он уже в `.gitignore`).

## Деплой в Sepolia

```powershell
npx hardhat ignition deploy --network sepolia ignition/modules/Poster-deploy.ts
```

## Верификация в Etherscan

```powershell
npx hardhat verify etherscan --network sepolia <АДРЕС_КОНТРАКТА>
```

## Результат деплоя

- Сеть: **Sepolia** (chainId `11155111`)
- Адрес контракта: `0xE399f8eD486b0f3791909Ea7c155cEE1B621bca3`
- Etherscan: https://sepolia.etherscan.io/address/0xE399f8eD486b0f3791909Ea7c155cEE1B621bca3#code

## Технологии

- Solidity `0.8.34`
- Hardhat 3 и Hardhat Ignition
- viem и нативный тест-раннер Node.js (`node:test`)
