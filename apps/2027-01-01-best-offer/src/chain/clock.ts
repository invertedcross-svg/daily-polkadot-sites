// drand's number for a round, from whichever of its public addresses answers. Whoever answers, the
// number is checked against the clock's public key before it opens anything.

import { bls12_381 as bls } from "@noble/curves/bls12-381";
import { hexToBytes, sha256 } from "viem";
import { CLOCK, isSigned, roundFor } from "../domain/seal.ts";
import { insideHost, timeout } from "./host.ts";

export interface Clock {
  /** The public key that offers are locked to. */
  readonly key: string;
  /** The round that opens what closes at `opensAt`. */
  round(opensAt: number): number;
  /** Its number. Null when it isn't out yet, or nobody answers. */
  number(opensAt: number): Promise<string | null>;
}

const AT = ["api.drand.sh", "api2.drand.sh", "drand.cloudflare.com"] as const;

export class Drand implements Clock {
  readonly key = CLOCK.key;
  private known = new Map<number, string>();
  private asked: Promise<void> | null = null;

  round(opensAt: number): number { return roundFor(opensAt); }
  async number(opensAt: number): Promise<string | null> {
    const round = this.round(opensAt), have = this.known.get(round);
    if (have) return have;
    // Where the network is open already, nobody has to be asked.
    const at = (await this.ask(round, 4_000)) ?? (await (this.asked ??= this.allow().catch(() => undefined)), await this.ask(round, 8_000));
    if (at) this.known.set(round, at);
    return at;
  }
  private async ask(round: number, wait: number): Promise<string | null> {
    for (const host of AT) {
      const body = fetch(`https://${host}/${CLOCK.hash}/public/${round}`).then((x) => (x.ok ? (x.json() as Promise<unknown>) : null)).catch(() => null);
      const r = (await timeout(body, wait, null)) as { signature?: unknown } | null;
      if (typeof r?.signature === "string" && isSigned(round, r.signature)) return r.signature;
    }
    return null;
  }
  /** The app keeps the network shut until the person says yes to these addresses. */
  private async allow(): Promise<void> {
    if (!(await insideHost())) return;
    const { requestPermission } = await import("@parity/product-sdk-host");
    await timeout(requestPermission({ tag: "Remote", value: { domains: [...AT] } } as never), 60_000, null);
  }
}

const SECRET = 0x5ea1ed0ffe25n;
/** A clock for the sample and the tests, with a key of its own and the same round every time, so it works in any time zone. Ask it only once the time has come. */
export class PretendClock implements Clock {
  readonly key = PretendClock.keyOf();
  /** False acts as if no address answers. */
  works = true;
  private static kept = "";
  static keyOf(): string { return (PretendClock.kept ||= bls.G2.ProjectivePoint.BASE.multiply(SECRET).toHex(true)); }
  round(): number { return 1000; }
  async number(): Promise<string | null> {
    if (!this.works) return null;
    const round = this.round();
    const h = bls.G1.hashToCurve(hexToBytes(sha256(`0x${round.toString(16).padStart(16, "0")}`)), { DST: "BLS_SIG_BLS12381G1_XMD:SHA-256_SSWU_RO_NUL_" }) as unknown as InstanceType<typeof bls.G1.ProjectivePoint>;
    return h.multiply(SECRET).toHex(true);
  }
}
