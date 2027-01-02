// The parcels on Paseo's Bulletin chain, named by the fingerprint that the contract keeps. Bulletin
// keeps a file for two weeks after it was last stored, and anyone may store the same one again: the
// fingerprint stays the same, and the two weeks start over. The chain says itself when that was.
// The adapter is the one Fifty Across uses, with until() added.

import { ChainError, detailOf } from "./errors.ts";
import { allow, insideHost, timeout } from "./host.ts";
import type { Files, Hex, Till } from "./ports.ts";

type Sdk = typeof import("@parity/product-sdk-cloud-storage");
type Client = Awaited<ReturnType<Sdk["CloudStorageClient"]["create"]>>;
const sdk = (): Promise<Sdk> => import("@parity/product-sdk-cloud-storage");

/** Seconds a block, on Bulletin. The probe of 26 Dec 2026 measured 6 over a thousand blocks. */
const BLOCK = 6;
/** The part of the chain's storage that until() reads. */
interface Shelf {
  TransactionStorage: { TransactionByContentHash: { getValue(key: string): Promise<readonly [number, number] | undefined> }; RetentionPeriod: { getValue(): Promise<number> } };
  System: { Number: { getValue(): Promise<number> } };
}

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

  /** The block a file was last stored in, plus the time the chain keeps it. */
  async until(digest: Hex): Promise<Till | null> {
    const q = (await this.ready()).api.query as unknown as Shelf;
    const read = Promise.all([q.TransactionStorage.TransactionByContentHash.getValue(digest), q.TransactionStorage.RetentionPeriod.getValue(), q.System.Number.getValue()]);
    const r = await timeout(read.catch(() => null), 15_000, null);
    if (!r) throw new ChainError({ code: "timeout", during: "files" });
    const [spot, keeps, head] = r;
    return spot ? { at: Math.floor(Date.now() / 1000) + (spot[0] + keeps - head) * BLOCK, stored: spot[0] } : null;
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
