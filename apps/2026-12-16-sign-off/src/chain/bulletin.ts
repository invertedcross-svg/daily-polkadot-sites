// The delivered previews and files, encrypted on the freelancer's device, stored on Paseo's
// Bulletin chain through the Polkadot app's Cloud Storage, and fetched back by CID. Bulletin keeps
// data for about two weeks, which is why a job's files must be collected within 12 days of the
// latest delivery (the contract enforces this) and why the freelancer can share them again.

import { ChainError, type Files } from "./types.ts";
import { askBulletin, timeout } from "./host.ts";
import { getPieces, putPieces, store, type Uploads } from "./upload.ts";

type Client = Awaited<ReturnType<typeof import("@parity/product-sdk-cloud-storage").CloudStorageClient.create>>;

export class BulletinFiles implements Files {
  readonly kind = "bulletin" as const;
  private client: Promise<Client> | null = null;

  /** `signer` is the person's product-account signer from the Polkadot app, read on each store. */
  constructor(private signer: () => unknown | null) {}

  private open(): Promise<Client> {
    if (!this.client) {
      this.client = (async () => {
        const { CloudStorageClient, createLazySigner } = await import("@parity/product-sdk-cloud-storage");
        const lazy = createLazySigner(() => this.signer() as never, "Sign in to the Polkadot app to deliver files.");
        return CloudStorageClient.create({ environment: "paseo", signer: lazy });
      })();
      this.client.catch(() => { this.client = null; });
    }
    return this.client;
  }

  async put(bytes: Uint8Array, onStatus?: (s: string) => void): Promise<string> {
    const { hashToCid } = await import("@parity/product-sdk-cloud-storage");
    return putPieces(bytes, async (piece, n, of) => {
      onStatus?.(of > 1 ? `Storing the encrypted files on Bulletin, ${n} of ${of}` : "Storing the encrypted files on Bulletin");
      return hashToCid((await store(piece, UPLOADS)) as `0x${string}`).toString();
    });
  }

  async get(cid: string): Promise<Uint8Array> {
    const client = await timeout(this.open(), 20_000, null);
    if (!client) throw new ChainError("Couldn't reach Bulletin, Paseo's file store. Try again in a minute.", "Bulletin");
    return getPieces(cid, async (one) => {
      const r = await client.fetchBytes(one, { lookupTimeoutMs: 45_000 });
      if (!r.ok) throw new ChainError("Bulletin couldn't find these files. They may have expired: ask for them to be shared again.", "Gone");
      return r.value;
    });
  }
}

/**
 * The app signs an upload with the account that holds the file allowance. That is not the person's
 * account, so an upload signed by the person is turned away with "Payment", however often the app says yes.
 */
const UPLOADS: Uploads = {
  upload: async (bytes) => {
    const app = await (await import("@parity/product-sdk-host")).getPreimageManager();
    if (!app) throw new ChainError("Open Sign Off in the Polkadot app to deliver files.", "NoHost");
    return timeout(app.submit(bytes), 120_000, null);
  },
  ask: askBulletin,
  pause: (ms) => new Promise((r) => setTimeout(r, ms)),
};
