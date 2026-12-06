import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

export default buildModule("SofyaCoin", (m) => {
  const token = m.contract("Token", ["SofyaCoin", "SC", 10000n * 10n ** 18n]);
  return { token };
});
