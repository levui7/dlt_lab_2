import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";
const DEFAULT_TOKEN_ADDRESS = "0x3Eb8ACc7F378cd381baD682489B7B810b176a4ee";
const DEFAULT_THRESHOLD = 10n * 10n ** 18n;
const DEFAULT_NEW_OWNER = "0x9637811Bd7DE9f3BB74e532Bb2Ad0B38e21F7C4C";

export default buildModule("PosterModule", (m) => {
  const tokenAddress = m.getParameter("tokenAddress", DEFAULT_TOKEN_ADDRESS);
  const threshold = m.getParameter("threshold", DEFAULT_THRESHOLD);
  const newOwner = m.getParameter("newOwner", DEFAULT_NEW_OWNER);

  const poster = m.contract("Poster", [ZERO_ADDRESS, 0n]);

  m.call(poster, "setTokenAddress", [tokenAddress]);
  m.call(poster, "setThreshold", [threshold]);
  m.call(poster, "transferOwnership", [newOwner]);

  return { poster };
});
