// The keys this device holds, in the Polkadot app's storage for Sign Off (else the browser's):
// each job's link key (to read its words and open its files) and, for jobs this person wrote,
// the secret behind the file key. The chat worker reads the same storage, so the room can name
// the job and collect without asking again. Nothing here ever leaves the device except as the
// link the freelancer chooses to send, or the secret she publishes by collecting.

import { b64url, fromB64url, fromHex, toHex } from "../domain/crypto.ts";

export interface KV {
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown): Promise<void>;
}

export class KeyRing {
  private chain: Promise<void> = Promise.resolve();
  constructor(private kv: KV) {}

  private async map(name: "links" | "secrets"): Promise<Record<string, string>> {
    const m = await this.kv.get<Record<string, string>>(name);
    return m && typeof m === "object" ? m : {};
  }

  /** Writes go one after another so two quick saves never lose each other. */
  private write(name: "links" | "secrets", id: number, value: string) {
    this.chain = this.chain.then(async () => {
      const m = await this.map(name);
      if (m[String(id)] === value) return;
      m[String(id)] = value;
      await this.kv.set(name, m);
    }).catch(() => undefined);
    return this.chain;
  }

  async link(id: number): Promise<Uint8Array | null> {
    const v = (await this.map("links"))[String(id)];
    try { return v ? fromB64url(v) : null; } catch { return null; }
  }
  async secret(id: number): Promise<Uint8Array | null> {
    const v = (await this.map("secrets"))[String(id)];
    try { return v ? fromHex(v) : null; } catch { return null; }
  }
  saveLink(id: number, key: Uint8Array) { return this.write("links", id, b64url(key)); }
  saveSecret(id: number, secret: Uint8Array) { return this.write("secrets", id, toHex(secret)); }
  /** Jobs this device has a link for (the chat follows them). */
  async followed(): Promise<number[]> {
    return Object.keys(await this.map("links")).map(Number).filter((n) => Number.isInteger(n) && n >= 0);
  }
}
