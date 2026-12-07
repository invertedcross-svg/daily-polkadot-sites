// Shared helpers: chain client for Paseo (Next) Asset Hub and the dev deployer.
import { createClient } from "polkadot-api";
import { getWsProvider } from "polkadot-api/ws";
import { createDevSigner, getDevPublicKey, submitAndWatch, formatDispatchError } from "@parity/product-sdk-tx";
import { ss58Encode, deriveH160 } from "@parity/product-sdk-address";
import { paseo_asset_hub } from "@parity/product-sdk-descriptors/paseo-asset-hub";

// Same Asset Hub endpoint polkadot-app-deploy uses for its default "paseo-next-v2"
// environment, which is the chain the Polkadot app and paseo.li sites run on.
export const RPC = process.env.ASSET_HUB_RPC || "wss://paseo-asset-hub-next-rpc.polkadot.io";

export function connect() {
  const client = createClient(getWsProvider(RPC));
  return { client, api: client.getTypedApi(paseo_asset_hub) };
}

// The deployer is a public testnet dev account (default Alice, the same funded key the
// site deploy uses). Anyone can sign as it, so a contract must never trust it as an admin.
export function deployer(name = process.env.DEPLOYER || "Alice") {
  const pk = getDevPublicKey(name);
  return { name, signer: createDevSigner(name), ss58: ss58Encode(pk, 42), h160: deriveH160(pk) };
}

export const toHex = (u8) => "0x" + Buffer.from(u8).toString("hex");
export const fromHex = (h) => Uint8Array.from(Buffer.from(String(h).replace(/^0x/, ""), "hex"));
export const json = (x) => JSON.stringify(x, (_k, v) => (typeof v === "bigint" ? v.toString() : v instanceof Uint8Array ? toHex(v) : v), 2);

// Revive needs the deployer's 32-byte account mapped to its 20-byte address, unless the
// runtime maps accounts automatically.
export async function ensureMapped(api, who) {
  const auto = await api.constants.Revive.AutoMap().catch(() => false);
  if (auto) return "auto";
  const mapped = await api.query.Revive.OriginalAccount.getValue(who.h160);
  if (mapped) return "already";
  const res = await submitAndWatch(api.tx.Revive.map_account(), who.signer, { waitFor: "finalized" });
  if (!res.ok) throw new Error("map_account failed: " + json(res.error));
  if (!res.value.ok) throw new Error("map_account dispatch failed: " + formatDispatchError(res.value.dispatchError));
  return "mapped";
}

export { submitAndWatch, formatDispatchError };
