import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { network } from "hardhat";
import { keccak256, toHex } from "viem";

const THRESHOLD = 10n;
const TOKEN_SUPPLY = 100n;

describe("Poster", async function () {
  const { viem } = await network.create();
  const publicClient = await viem.getPublicClient();
  const walletClients = await viem.getWalletClients();
  const creator = walletClients[0];
  const creatorAddress = creator.account.address;
  const malicious = walletClients[1];
  const maliciousAddress = malicious.account.address;
  const newOwner = walletClients[2];
  const newOwnerAddress = newOwner.account.address;

  async function deploy() {
    const token = await viem.deployContract("Token", [
      "TestToken",
      "TTKN",
      TOKEN_SUPPLY,
    ]);
    const poster = await viem.deployContract("Poster", [
      token.address,
      THRESHOLD,
    ]);

    return { token, poster };
  }

  it("post ok with exactly the threshold balance", async function () {
    const { token, poster } = await deploy();

    await token.write.transfer([maliciousAddress, TOKEN_SUPPLY - THRESHOLD], {
      account: creator.account,
    });
    assert.equal(await token.read.balanceOf([creatorAddress]), THRESHOLD);

    const deploymentBlock = await publicClient.getBlockNumber();
    const eventsBefore = await publicClient.getContractEvents({
      address: poster.address,
      abi: poster.abi,
      eventName: "NewPost",
      fromBlock: deploymentBlock,
      strict: true,
    });
    assert.deepEqual(eventsBefore, []);

    const content = "Hello, world!";
    const tag = "hello";
    await poster.write.post([content, tag], { account: creator.account });

    const eventsAfter = await publicClient.getContractEvents({
      address: poster.address,
      abi: poster.abi,
      eventName: "NewPost",
      fromBlock: deploymentBlock,
      strict: true,
    });
    assert.equal(eventsAfter.length, 1);
    const posted = eventsAfter[0];
    assert.equal(posted.args.user.toLowerCase(), creatorAddress.toLowerCase());
    assert.equal(posted.args.content, content);
    assert.equal(posted.args.tag, keccak256(toHex(tag)));
  });

  it("rejects post without enough tokens", async function () {
    const { token, poster } = await deploy();

    assert.equal(await token.read.balanceOf([maliciousAddress]), 0n);

    await assert.rejects(
      poster.write.post(["Hello, world!", "hello"], {
        account: malicious.account,
      }),
      /Not enough tokens/,
    );
  });

  it("owner can change the threshold", async function () {
    const { token, poster } = await deploy();

    await token.write.mint([maliciousAddress, 5n], {
      account: creator.account,
    });

    await assert.rejects(
      poster.write.post(["Hello, world!", "hello"], {
        account: malicious.account,
      }),
      /Not enough tokens/,
    );

    await poster.write.setThreshold([5n], { account: creator.account });
    assert.equal(await poster.read.threshold(), 5n);

    await poster.write.post(["Hello, world!", "hello"], {
      account: malicious.account,
    });
  });

  it("owner can change the token address", async function () {
    const { token, poster } = await deploy();
    const anotherToken = await viem.deployContract("Token", [
      "AnotherToken",
      "ATKN",
      TOKEN_SUPPLY,
    ]);

    await anotherToken.write.mint([maliciousAddress, THRESHOLD], {
      account: creator.account,
    });

    await assert.rejects(
      poster.write.post(["Hello, world!", "hello"], {
        account: malicious.account,
      }),
      /Not enough tokens/,
    );

    await poster.write.setTokenAddress([anotherToken.address], {
      account: creator.account,
    });
    assert.equal(
      (await poster.read.tokenAddress()).toLowerCase(),
      anotherToken.address.toLowerCase(),
    );
    assert.equal(await token.read.balanceOf([maliciousAddress]), 0n);
    assert.equal(
      await anotherToken.read.balanceOf([maliciousAddress]),
      THRESHOLD,
    );

    await poster.write.post(["Hello, world!", "hello"], {
      account: malicious.account,
    });
  });

  it("only owner can configure the poster", async function () {
    const { poster } = await deploy();

    await assert.rejects(
      poster.write.setThreshold([5n], { account: malicious.account }),
      /Ownable: caller is not the owner/,
    );
    await assert.rejects(
      poster.write.setTokenAddress([maliciousAddress], {
        account: malicious.account,
      }),
      /Ownable: caller is not the owner/,
    );
    await assert.rejects(
      poster.write.transferOwnership([maliciousAddress], {
        account: malicious.account,
      }),
      /Ownable: caller is not the owner/,
    );
  });

  it("transfers ownership", async function () {
    const { poster } = await deploy();

    await poster.write.transferOwnership([newOwnerAddress], {
      account: creator.account,
    });
    assert.equal(
      (await poster.read.owner()).toLowerCase(),
      newOwnerAddress.toLowerCase(),
    );

    await assert.rejects(
      poster.write.setThreshold([5n], { account: creator.account }),
      /Ownable: caller is not the owner/,
    );

    await poster.write.setThreshold([5n], { account: newOwner.account });
    assert.equal(await poster.read.threshold(), 5n);
  });
});
