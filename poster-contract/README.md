# Контракты Poster и Token (Hardhat 3)

Смарт-контракты для лабораторной работы № 4: `Poster` с token-gating и ERC-20 токен `SofyaCoin` (`SC`) для проверки доступа. Проект развёрнут в тестовой сети Sepolia.

## Структура проекта

```
contracts/    Solidity-контракты (Poster.sol, Token.sol)
test/         интеграционные тесты на TypeScript
ignition/     модуль деплоя Hardhat Ignition
hardhat.config.ts
```

## Установка

```powershell
cd C:\Users\Sofya\Desktop\dlt_lab2\poster-contract
npm install
```

## Контракт Poster

`Poster` хранит:

- `tokenAddress` — адрес ERC-20 токена, по которому проверяется доступ;
- `threshold` — минимальный баланс токена для публикации;
- `owner` — владелец контракта.

Публикация `post(string content, string tag)` разрешена только при балансе `IERC20(tokenAddress).balanceOf(msg.sender) >= threshold`. Владелец может менять `tokenAddress` и `threshold` через `setTokenAddress` и `setThreshold`, а также передать владение через `transferOwnership`.

## Тесты

Запуск всех тестов:

```powershell
npx hardhat test
```

Ожидаемый результат: `6 passing`. Тесты проверяют публикацию при достаточном балансе, отказ при недостаточном балансе, работу с точным порогом, изменение токена и порога, проверку владельца и передачу владения.

Отдельно можно запустить Solidity- или TypeScript-тесты:

```powershell
npx hardhat test solidity
npx hardhat test nodejs
```

Проверка типов:

```powershell
npx tsc --noEmit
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

Модуль `ignition/modules/Poster-deploy.ts`:

- разворачивает `Poster` с нулевыми начальными `tokenAddress` и `threshold`;
- вызывает `setTokenAddress`, `setThreshold` и `transferOwnership`;
- принимает параметры `tokenAddress`, `threshold`, `newOwner` (по умолчанию используются значения текущего деплоя).

Запуск:

```powershell
npx hardhat ignition deploy --network sepolia ignition/modules/Poster-deploy.ts
```

Проверка статуса деплоя:

```powershell
npx hardhat ignition status chain-11155111
```

## Верификация в Etherscan

```powershell
npx hardhat verify etherscan --network sepolia 0x800Eea32ecE78Af837f7298C69307C6fFBDf078B
```

## Результат деплоя

- Сеть: **Sepolia** (chainId `11155111`)
- `Poster`: `0x800Eea32ecE78Af837f7298C69307C6fFBDf078B`, блок `12283997`
- Токен `SofyaCoin` (`SC`): `0x3Eb8ACc7F378cd381baD682489B7B810b176a4ee`, `decimals = 18`
- Порог: `10000000000000000000` = 10 SC
- Владелец: `0x9637811Bd7DE9f3BB74e532Bb2Ad0B38e21F7C4C`
- Etherscan: https://sepolia.etherscan.io/address/0x800Eea32ecE78Af837f7298C69307C6fFBDf078B#code
- Blockscout: https://eth-sepolia.blockscout.com/address/0x800Eea32ecE78Af837f7298C69307C6fFBDf078B#code

## Технологии

- Solidity `0.8.34`
- Hardhat 3 и Hardhat Ignition
- OpenZeppelin Contracts: `ERC20`, `Ownable`, `Context`
- viem и нативный тест-раннер Node.js (`node:test`)
