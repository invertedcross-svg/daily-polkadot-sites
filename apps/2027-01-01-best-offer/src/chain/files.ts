// Sealed photos on Paseo's Bulletin chain, named by the fingerprint that a link or a claim carries.
// Bulletin keeps a file for two weeks after it was last stored, longer than a claim can last, and
// anyone may store the same one again. The adapter is the one Going Dutch uses.

import { ChainError, detailOf, submitFailure } from "./errors.ts";
import { allow, insideHost, timeout } from "./host.ts";
import type { Files, Hex } from "./ports.ts";

type Sdk = typeof import("@parity/product-sdk-cloud-storage");
type Client = Awaited<ReturnType<Sdk["CloudStorageClient"]["create"]>>;
const sdk = (): Promise<Sdk> => import("@parity/product-sdk-cloud-storage");

export class BulletinFiles implements Files {
  private client: Promise<Client> | null = null;
  private allowed = false;
  private signer: () => unknown;

  /** `signer` gives the signed-in account's signer at the moment of a store. */
  constructor(signer: () => unknown) { this.signer = signer; }

  private async ready(): Promise<Client> {
    this.client ??= (async () => {
      if (!(await insideHost())) throw new ChainError({ code: "no-host" });
      const { CloudStorageClient, createLazySigner } = await sdk();
      return CloudStorageClient.create({ environment: "paseo", signer: createLazySigner(() => this.signer() as never) });
    })();
    this.client.catch(() => { this.client = null; });
    const c = await timeout(this.client, 20_000, null);
    if (!c) throw new ChainError({ code: "timeout", during: "files" });
    return c;
  }

  async put(bytes: Uint8Array): Promise<Hex> {
    if (!this.signer()) throw new ChainError({ code: "no-account" });
    const client = await this.ready();
    if (!this.allowed) {
      this.allowed = await allow({ tag: "BulletinAllowance", value: undefined });
      if (!this.allowed) throw new ChainError({ code: "not-allowed" });
    }
    for (let left = 4; ; left--) {
      const sent = await timeout(client.store(bytes).send().then((r) => ({ cid: r.cid?.toString() ?? "", why: "no content ID" }), (e: unknown) => ({ cid: "", why: detailOf(e) })), 120_000, null);
      if (!sent) throw new ChainError({ code: "unconfirmed" }, "unknown");
      if (sent.cid) return (await sdk()).cidToPreimageKey(sent.cid).toLowerCase() as Hex;
      const failed = submitFailure(sent.why, false);
      // A fresh allowance takes some seconds to land, and until then the chain turns the file away unpaid.
      if (failed.failure.code !== "fees-short" || left === 0) throw failed;
      await new Promise((r) => setTimeout(r, 6000));
    }
  }

  async get(digest: Hex): Promise<Uint8Array | null> {
    const client = await this.ready();
    const r = await timeout(client.fetchBytes((await sdk()).hashToCid(digest), { lookupTimeoutMs: 45_000 }), 50_000, null);
    return r?.ok && (await hasDigest(r.value, digest)) ? r.value : null;
  }
}

/** Whoever served the bytes, they must hash to the fingerprint they were asked for by. */
export async function hasDigest(bytes: Uint8Array, digest: Hex): Promise<boolean> {
  try {
    const { calculateCid, hashToCid, parseCid } = await sdk();
    const want = parseCid(hashToCid(digest));
    return (await calculateCid(bytes, want.code, want.multihash.code)).equals(want);
  } catch { return false; }
}
