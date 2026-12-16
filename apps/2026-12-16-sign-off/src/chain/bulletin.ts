// The delivered previews and files, encrypted on the freelancer's device, stored on Paseo's
// Bulletin chain through the Polkadot app's Cloud Storage, and fetched back by CID. Bulletin keeps
// data for about two weeks, which is why a job's files must be collected within 12 days of the
// latest delivery (the contract enforces this) and why the freelancer can share them again.

import { ChainError, type Files } from "./types.ts";
import { askBulletin, timeout } from "./host.ts";

type Client = Awaited<ReturnType<typeof import("@parity/product-sdk-cloud-storage").CloudStorageClient.create>>;

export class BulletinFiles implements Files {
  readonly kind = "bulletin" as const;
  private client: Promise<Client> | null = null;
  private allowed = false;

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
    if (!this.allowed) {
      onStatus?.("Asking the Polkadot app for file storage");
      this.allowed = await askBulletin();
      if (!this.allowed) throw new ChainError("The Polkadot app didn't give Sign Off file storage, so nothing was delivered.", "NoStorage");
    }
    onStatus?.("Storing the encrypted files on Bulletin");
    const client = await timeout(this.open(), 20_000, null);
    if (!client) throw new ChainError("Couldn't reach Bulletin, Paseo's file store. Nothing was delivered; try again in a minute.", "Bulletin");
    try {
      const r = await client.store(bytes).send();
      if (!r.cid) throw new Error("no CID");
      return r.cid.toString();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      throw new ChainError(`Bulletin didn't store the files (${msg.slice(0, 100)}). Nothing was delivered.`, "Bulletin");
    }
  }

  async get(cid: string): Promise<Uint8Array> {
    const client = await timeout(this.open(), 20_000, null);
    if (!client) throw new ChainError("Couldn't reach Bulletin, Paseo's file store. Try again in a minute.", "Bulletin");
    const r = await client.fetchBytes(cid, { lookupTimeoutMs: 45_000 });
    if (!r.ok) throw new ChainError("Bulletin couldn't find these files. They may have expired: ask for them to be shared again.", "Gone");
    return r.value;
  }
}
