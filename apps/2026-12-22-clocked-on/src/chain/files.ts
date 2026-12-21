// Sealed records on Paseo's Bulletin chain, stored and fetched by content ID through the app's
// Cloud Storage. Bulletin keeps a file for about two weeks. The key is only ever in the link.

import { ChainError, detailOf } from "./errors.ts";
import { insideHost, timeout } from "./host.ts";
import type { Files } from "./ports.ts";

type Sdk = typeof import("@parity/product-sdk-cloud-storage");
type Client = Awaited<ReturnType<Sdk["CloudStorageClient"]["create"]>>;
const sdk = (): Promise<Sdk> => import("@parity/product-sdk-cloud-storage");

export class BulletinFiles implements Files {
  private client: Promise<Client> | null = null;
  private allowed = false;
  private signer: () => unknown;

  /** `signer` gives the signed-in account's signer at the moment of a store. */
  constructor(signer: () => unknown) { this.signer = signer; }

  private open(): Promise<Client> {
    this.client ??= (async () => {
      if (!(await insideHost())) throw new ChainError({ code: "no-host" });
      const { CloudStorageClient, createLazySigner } = await sdk();
      return CloudStorageClient.create({ environment: "paseo", signer: createLazySigner(() => this.signer() as never) });
    })();
    this.client.catch(() => { this.client = null; });
    return this.client;
  }

  private async ready(): Promise<Client> {
    const c = await timeout(this.open(), 20_000, null);
    if (!c) throw new ChainError({ code: "timeout", during: "files" });
    return c;
  }

  async put(bytes: Uint8Array): Promise<string> {
    if (!this.signer()) throw new ChainError({ code: "no-account" });
    const client = await this.ready();
    if (!this.allowed) {
      const { requestResourceAllocation } = await import("@parity/product-sdk-host");
      const r = await timeout(requestResourceAllocation([{ tag: "BulletinAllowance", value: undefined }]), 60_000, null);
      this.allowed = r?.ok === true && r.value[0] === "Allocated";
      if (!this.allowed) throw new ChainError({ code: "not-allowed" });
    }
    const sent = await timeout(client.store(bytes).send().then((r) => ({ cid: r.cid?.toString() ?? "" }), (e: unknown) => ({ cid: "", why: detailOf(e) })), 120_000, null);
    if (!sent) throw new ChainError({ code: "unconfirmed" }, "unknown");
    if (!sent.cid) throw new ChainError({ code: "submit", detail: "why" in sent ? sent.why : "no content ID" });
    return sent.cid;
  }

  async get(cid: string): Promise<Uint8Array | null> {
    const client = await this.ready();
    const r = await timeout(client.fetchBytes(cid, { lookupTimeoutMs: 45_000 }), 50_000, null);
    if (!r?.ok) return null;
    return (await isContentOf(r.value, cid)) ? r.value : null;
  }
}

/** The bytes must hash to the ID they were asked for by, whoever served them. */
export async function isContentOf(bytes: Uint8Array, cid: string): Promise<boolean> {
  try {
    const { calculateCid, parseCid } = await sdk();
    const want = parseCid(cid);
    return (await calculateCid(bytes, want.code, want.multihash.code)).equals(want);
  } catch { return false; }
}

/** Files in memory, for the sample and the tests. */
export class FakeFiles implements Files {
  private kept = new Map<string, Uint8Array>();
  delay = 0;
  async put(bytes: Uint8Array): Promise<string> {
    if (this.delay) await new Promise((r) => setTimeout(r, this.delay));
    const cid = `sample${this.kept.size + 1}`;
    this.kept.set(cid, bytes);
    return cid;
  }
  async get(cid: string): Promise<Uint8Array | null> { return this.kept.get(cid) ?? null; }
}
