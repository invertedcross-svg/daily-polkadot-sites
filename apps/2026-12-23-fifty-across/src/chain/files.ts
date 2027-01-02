// The puzzles' files on Paseo's Bulletin chain, named by the fingerprint that the contract keeps.
// Bulletin keeps a file for about two weeks, and anyone may put the same file back: the fingerprint
// is the same. The product's own puzzles also travel with the page, so they never run out.

import { keccak256 } from "viem";
import { ChainError, detailOf } from "./errors.ts";
import { allow, insideHost, timeout } from "./host.ts";
import type { Files, Hex } from "./ports.ts";

type Sdk = typeof import("@parity/product-sdk-cloud-storage");
type Client = Awaited<ReturnType<Sdk["CloudStorageClient"]["create"]>>;
const sdk = (): Promise<Sdk> => import("@parity/product-sdk-cloud-storage");

/** Bulletin's own time limit for a file, in seconds. */
export const KEPT_FOR = 14 * 86_400;

export class BulletinFiles implements Files {
  private client: Promise<Client> | null = null;
  private signer: () => unknown;
  private own: (digest: Hex) => Promise<Uint8Array | null>;

  /** `signer` gives the signed-in account's signer at the moment of a store. `own` finds a file the page brought along. */
  constructor(signer: () => unknown, own: (digest: Hex) => Promise<Uint8Array | null> = async () => null) { this.signer = signer; this.own = own; }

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
    if (!(await hasDigest(bytes, key))) throw new ChainError({ code: "photo", detail: "a different fingerprint" });
    return key;
  }

  async get(digest: Hex): Promise<Uint8Array | null> {
    const near = await this.own(digest).catch(() => null);
    if (near && (await hasDigest(near, digest))) return near;
    const client = await this.ready();
    const r = await timeout(client.fetchBytes((await sdk()).hashToCid(digest), { lookupTimeoutMs: 45_000 }), 50_000, null);
    return r?.ok && (await hasDigest(r.value, digest)) ? r.value : null;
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

/** Whoever served the bytes, they must hash to the fingerprint they were asked for by. */
export async function hasDigest(bytes: Uint8Array, digest: Hex): Promise<boolean> {
  try {
    const { calculateCid, hashToCid, parseCid } = await sdk();
    const want = parseCid(hashToCid(digest));
    return (await calculateCid(bytes, want.code, want.multihash.code)).equals(want);
  } catch { return false; }
}

/** Files in memory, for the sample and the tests. */
export class FakeFiles implements Files {
  delay = 0;
  /** False acts as if nothing can be reached. */
  works = true;
  private kept = new Map<Hex, Uint8Array>();

  /** Puts a file there before the story starts. */
  seed(bytes: Uint8Array): Hex { const d = keccak256(bytes); this.kept.set(d, bytes); return d; }
  /** Bulletin lets a file go after two weeks. */
  drop(digest: Hex) { this.kept.delete(digest); }
  async put(bytes: Uint8Array): Promise<Hex> { await this.reach(); return this.seed(bytes); }
  async get(digest: Hex): Promise<Uint8Array | null> { await this.reach(); return this.kept.get(digest) ?? null; }
  private async reach() {
    if (this.delay) await new Promise((r) => setTimeout(r, this.delay));
    if (!this.works) throw new ChainError({ code: "timeout", during: "files" });
  }
}
