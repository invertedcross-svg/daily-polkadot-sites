// What every screen reads: this person's loans from the contract, and the names, links and photos
// that only this phone knows.

import { readMine, readUsed, yesSignal, type Mine, type Signal } from "../chain/deposits.ts";
import { ChainError, toChainError, type Failure } from "../chain/errors.ts";
import type { Contract, Files, Hex, KV, Live } from "../chain/ports.ts";
import { NOBODY, type Loan } from "../domain/deposit.ts";
import { isYesTo, keyFor, lendHash, openShort, proofOf, readYes, roomOf, sealShort, termsOf, yesHash, type Invite, type Offer, type Photo } from "../domain/link.ts";
import { isPhoto, packTold, seal, unpackTold, unseal, type Told } from "../domain/seal.ts";
import { sha256 } from "viem";
import { addAsker, addJudge, forget, hearYes, keep, keyOf, known, openBook, type Book, type BookKeeper, type Judge, type Known } from "./book.ts";
import { createStore } from "./store.ts";

export interface Deps {
  sample: boolean;
  /** Reads without asking anyone. */
  reader(): Promise<Contract>;
  /** The contract with the person's account. It may prompt. */
  signer(): Promise<Contract>;
  kv: KV;
  files: Files;
  live: Live<Signal>;
  username(): Promise<string | null>;
  random(bytes: number): Hex;
}
export interface Terms { thing: string; to: string; amount: bigint; backAt: number; judge: Judge | null }
interface View { me: string | null; now: number; mine: Mine[] | null; book: Book; trouble: Failure | null; waiting: Known[] }

const toB64 = (b: Uint8Array) => btoa(Array.from(b, (x) => String.fromCharCode(x)).join(""));
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export class World {
  readonly sample: boolean;
  readonly state = createStore<View>({ me: null, now: 0, mine: null, book: { me: "", links: {}, judges: [], askers: {} }, trouble: null, waiting: [] });
  readonly books: BookKeeper;
  private d: Deps;
  private told = new Map<string, Promise<Told | null>>();
  private rooms = new Map<string, () => void>();

  constructor(d: Deps) {
    this.d = d;
    this.sample = d.sample;
    this.books = openBook(d.kv);
  }

  /** Reads everything again. It never throws: `trouble` says what is wrong. */
  async look(): Promise<void> {
    const book = await this.books.read();
    try {
      const c = await this.d.reader();
      const mine = await readMine(c);
      const locked = new Set(mine.map((m) => m.loan.terms));
      const me = c.me();
      const waiting = Object.keys(book.links).filter((t) => !locked.has(t)).map((t) => known(book, t)).filter((k): k is Known => k !== null && k.offer.lender === me && k.offer.backAt > c.now()).sort((a, b) => b.at - a.at);
      this.state.set({ me, now: c.now(), mine, book, trouble: null, waiting });
    } catch (e) {
      const { failure } = toChainError(e);
      this.state.set({ book, trouble: failure });
    }
    this.listen(book);
  }
  async now(): Promise<number> { return (await this.d.reader()).now(); }
  async cash(): Promise<bigint | null> { return (await this.d.signer()).cash(); }
  /** The account that signs, asking for it when the app hasn't handed it over. */
  async account(): Promise<string | null> { return (await this.d.signer()).me(); }
  /** The account, before anything is stored or checked: the app may still be asking the person for it. */
  private async signedIn(): Promise<string> {
    const me = await this.account();
    if (!me) throw new ChainError({ code: "no-account" });
    return me;
  }
  find(id: number): Mine | null { return this.state.get().mine?.find((m) => m.id === id) ?? null; }
  /** The number of the loan a link became, or 0. */
  async used(o: Offer): Promise<number> { return readUsed(await this.d.reader(), o.lender, termsOf(o)); }

  // ---------------------------------------------------------------- links

  async name(): Promise<string> {
    const { me } = await this.books.read();
    return me || ((await this.d.username().catch(() => null)) ?? "").split(/[.\s]/)[0]!.slice(0, 24);
  }
  setName(me: string): Promise<Book> { return this.books.change((b) => ({ ...b, me })); }

  /** Makes the borrower's link. Nothing is sent: the borrower's money is the first thing that moves. */
  async link(t: Terms, from: string, photo: Uint8Array | null): Promise<Known | null> {
    const lender = await this.account();
    if (!lender) return null;
    const secret = t.judge?.secret ?? (await this.mySecret());
    const base = { thing: t.thing, from, to: t.to, judge: t.judge?.address ? t.judge.name : "", amount: t.amount, backAt: t.backAt, lender, decider: t.judge?.address ?? NOBODY, salt: this.d.random(6).slice(2) };
    let kept: Photo | null = null;
    // The photo is sealed with a key of its own, because the loan's key depends on the photo.
    if (photo) kept = { print: sha256(photo), blob: await this.d.files.put(await seal(photo, sha256(photo))) };
    const offer: Offer = { ...base, photo: kept };
    const key = keyFor(secret, termsOf(offer));
    const hash = lendHash(offer, key);
    const at = await this.now();
    await this.books.change((b) => keep({ ...b, me: from }, hash, at));
    if (photo) await this.d.kv.set(`photo:${termsOf(offer)}`, toB64(photo)).catch(() => undefined);
    await this.look();
    return { offer, key, hash, at };
  }
  /** Remembers a link that was opened here. */
  async open(hash: string): Promise<void> { const at = await this.now().catch(() => 0); await this.books.change((b) => keep(b, hash, at)); }
  async drop(k: Known): Promise<void> { await this.books.change((b) => forget(b, termsOf(k.offer))); await this.look(); }
  private async mySecret(): Promise<Hex> {
    const kept = await this.d.kv.get<Hex>("own-secret");
    if (kept) return kept;
    const made = this.d.random(32);
    await this.d.kv.set("own-secret", made);
    return made;
  }

  // ---------------------------------------------------------------- the person who settles

  async invite(name: string, from: string): Promise<Invite | null> {
    const lender = await this.account();
    if (!lender) return null;
    const secret = this.d.random(32);
    this.listen(await this.books.change((b) => addJudge({ ...b, me: from }, name, secret)));
    await this.look();
    return { from, name, lender, secret };
  }
  /** Says yes to an invitation. The link to send back is for when the live signal gets lost. */
  async agree(i: Invite): Promise<{ hash: string; address: string; heard: boolean } | null> {
    const address = await this.account();
    if (!address || address === i.lender) return null;
    const yes = { name: i.name, address, proof: proofOf(i.secret, address) };
    await this.books.change((b) => addAsker(b, i));
    const heard = await this.d.live.publish(roomOf(i.secret), yesSignal(yes)).catch(() => false);
    await this.look();
    return { hash: yesHash(yes), address, heard };
  }
  /** The name of whoever this yes came from, or null when it answers nothing asked here. */
  async hear(hash: string): Promise<string | null> {
    const y = readYes(hash);
    if (!y || y === "bad") return null;
    const b = await this.books.change((was) => hearYes(was, y));
    await this.look();
    return b.judges.find((j) => j.address === y.address && isYesTo(j.secret, y))?.name ?? null;
  }
  /** Listens for each yes still missing. */
  private listen(b: Book): void {
    for (const j of b.judges) {
      if (j.address !== null || this.rooms.has(j.secret)) continue;
      this.rooms.set(j.secret, this.d.live.subscribe(roomOf(j.secret), (s) => { void this.hear(s.yes); }));
    }
  }

  // ---------------------------------------------------------------- photos and words

  /** The photo of the first day: the lender's own copy, or the one behind the link. */
  async firstPhoto(o: Offer): Promise<Uint8Array | null> {
    if (!o.photo) return null;
    const slot = `photo:${termsOf(o)}`;
    const own = await this.d.kv.get<string>(slot).catch(() => null);
    if (own) { const b = fromB64(own); if (isPhoto(b, o.photo.print)) return b; }
    const sealed = await this.d.files.get(o.photo.blob).catch(() => null);
    const photo = sealed ? await unseal(sealed, o.photo.print) : null;
    if (!photo || !isPhoto(photo, o.photo.print)) return null;
    await this.d.kv.set(slot, toB64(photo)).catch(() => undefined);
    return photo;
  }
  /** Seals what the lender says about a loan and gives the fingerprint for the claim. */
  async note(l: Loan, words: string, after: Uint8Array | null): Promise<Hex | null> {
    const { book } = this.state.get();
    const [key, k] = [keyOf(book, l), known(book, l.terms)];
    if (!key || !k) return null;
    await this.signedIn();
    const before = await this.firstPhoto(k.offer);
    const short = after || before ? null : sealShort(words, key);
    if (short) return short;
    return this.d.files.put(await seal(packTold({ thing: k.offer.thing, from: k.offer.from, to: k.offer.to, words, before, after }), key));
  }
  /** What a claim says. Null when this phone has no key to it, or nobody keeps it any more. */
  claimOf(l: Loan): Promise<Told | null> {
    const going = this.told.get(l.note);
    if (going) return going;
    const p = this.readClaim(l).catch(() => null);
    this.told.set(l.note, p);
    void p.then((t) => { if (!t) this.told.delete(l.note); });
    return p;
  }
  private async readClaim(l: Loan): Promise<Told | null> {
    const { book } = this.state.get();
    const key = keyOf(book, l);
    if (!key) return null;
    const o = known(book, l.terms)?.offer;
    const short = openShort(l.note, key);
    if (short !== null) return { thing: o?.thing ?? "", from: o?.from ?? "", to: o?.to ?? "", words: short, before: null, after: null };
    const sealed = await this.d.files.get(l.note as Hex);
    const open = sealed ? await unseal(sealed, key) : null;
    const t = open ? unpackTold(open) : null;
    // A first-day photo that isn't the one in the link is left out: the link is what was agreed.
    return t && t.before && o && !(o.photo && isPhoto(t.before, o.photo.print)) ? { ...t, before: null } : t;
  }
}
