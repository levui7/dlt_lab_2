import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { network } from "hardhat";

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";

describe("Token", async function () {
  const { viem } = await network.create();
  const publicClient = await viem.getPublicClient();

  it("при создании выдает монеты", async function () {
    const totalBalance = 1000n * 10n ** 18n;
    const [creator] = await viem.getWalletClients();
    const startBlock = await publicClient.getBlockNumber();

    const token = await viem.deployContract("Token", [
      "HelloToken",
      "HELLO",
      totalBalance,
    ]);

    const creatorBalance = await token.read.balanceOf([
      creator.account.address,
    ]);
    assert.equal(creatorBalance, totalBalance);

    const events = await publicClient.getContractEvents({
      address: token.address,
      abi: token.abi,
      eventName: "Transfer",
      fromBlock: startBlock,
      strict: true,
    });

    assert.equal(events.length, 1);
    const [event] = events;
    assert.ok(event);
    assert.equal(event.args.from, ZERO_ADDRESS);
    assert.equal(
      event.args.to?.toLowerCase(),
      creator.account.address.toLowerCase(),
    );
    assert.equal(event.args.value, totalBalance);
  });

  it("Владелец может чеканить монеты. Не владелец не может", async function () {
    const totalBalance = 1000n * 10n ** 18n;
    const [owner, nonOwner] = await viem.getWalletClients();
    const token = await viem.deployContract("Token", [
      "HelloToken",
      "HELLO",
      totalBalance,
    ]);

    const mintAmount = 10n * 10n ** 18n;
    const mintBlock = await publicClient.getBlockNumber();

    const mintTxHash = await token.write.mint(
      [nonOwner.account.address, mintAmount],
      { account: owner.account },
    );
    await publicClient.waitForTransactionReceipt({ hash: mintTxHash });

    const nonOwnerBalance = await token.read.balanceOf([
      nonOwner.account.address,
    ]);
    assert.equal(nonOwnerBalance, mintAmount);

    const events = await publicClient.getContractEvents({
      address: token.address,
      abi: token.abi,
      eventName: "Transfer",
      fromBlock: mintBlock,
      strict: true,
    });

    const mintEvent = events.find(
      (item) =>
        item.args.from === ZERO_ADDRESS &&
        item.args.to?.toLowerCase() ===
          nonOwner.account.address.toLowerCase(),
    );

    assert.ok(mintEvent);
    assert.equal(mintEvent.args.value, mintAmount);

    try {
      await token.write.mint(
        [nonOwner.account.address, mintAmount],
        { account: nonOwner.account },
      );
      assert.fail("Expected mint call by non-owner to throw");
    } catch (error) {
      assert.match(
        (error as Error).message,
        /Ownable: caller is not the owner/,
      );
    }
  });
});