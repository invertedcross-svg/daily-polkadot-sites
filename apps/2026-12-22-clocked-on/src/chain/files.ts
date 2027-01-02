// Sealed records on Paseo's Bulletin chain, stored and fetched by content ID through the app's
// Cloud Storage. Bulletin keeps a file for about two weeks. The key is only ever in the link.

import { ChainError, detailOf } from "./errors.ts";
import { allow, insideHost, timeout } from "./host.ts";
import type { Files, Hex } from "./ports.ts";

type Sdk = typeof import("@parity/product-sdk-cloud-storage");
type Client = Awaited<ReturnType<Sdk["CloudStorageClient"]["create"]>>;
const sdk = (): Promise<Sdk> => import("@parity/product-sdk-cloud-storage");

export class BulletinFiles implements Files {
  private client: Promise<Client> | null = null;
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
    if (!(await insideHost())) throw new ChainError({ code: "no-host" });
    const key = await store(bytes, {
      // The app signs this with the account that holds the allowance. That is not the person's account, so
      // an upload signed by the person is turned away with "Payment", however often the app says yes.
      upload: async (b) => {
        const app = await (await import("@parity/product-sdk-host")).getPreimageManager();
        if (!app) throw new ChainError({ code: "no-host" });
        return timeout(app.submit(b), 120_000, null);
      },
      ask: () => allow({ tag: "BulletinAllowance", value: undefined }),
      pause: (ms) => new Promise((r) => setTimeout(r, ms)),
    });
    const cid = (await sdk()).hashToCid(key).toString();
    if (!(await isContentOf(bytes, cid))) throw new ChainError({ code: "photo", detail: "a different fingerprint" });
    return cid;
  }

  async get(cid: string): Promise<Uint8Array | null> {
    const client = await this.ready();
    const r = await timeout(client.fetchBytes(cid, { lookupTimeoutMs: 45_000 }), 50_000, null);
    if (!r?.ok) return null;
    return (await isContentOf(r.value, cid)) ? r.value : null;
  }
}

export interface Uploads {
  /** The key that the app stored the bytes under, or null when it gave no answer. */
  upload(bytes: Uint8Array): Promise<string | null>;
  ask(): Promise<boolean>;
  pause(ms: number): Promise<void>;
}
/** Stores the bytes through the app. The app finds the allowance itself, so it is asked for only when a try fails. */
export async function store(bytes: Uint8Array, u: Uploads, tries = 4): Promise<Hex> {
  for (let left = tries - 1; ; left--) {
    try {
      const key = await u.upload(bytes);
      if (key === null) throw new ChainError({ code: "photo", detail: "no answer" }, "unknown");
      return key.toLowerCase() as Hex;
    } catch (e) {
      if (e instanceof ChainError) throw e;
      const why = detailOf(e);
      if (/reject|cancel|denied|declin/i.test(why) && !/payment|invalid/i.test(why)) throw new ChainError({ code: "not-allowed" });
      if (left === 0) throw new ChainError({ code: "photo", detail: why.slice(0, 160) });
      // A fresh allowance takes some seconds to land.
      if (left === tries - 1) await u.ask();
      await u.pause(6000);
    }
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
