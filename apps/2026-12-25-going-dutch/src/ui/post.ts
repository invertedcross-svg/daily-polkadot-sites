// Posting a set: its files, one picture, what it cost and how many people split it.

import { parseCash } from "../domain/cash.ts";
import { MAX_PARCEL, type File_ } from "../domain/parcel.ts";
import { MAX_ASK, MIN_ASK, plan } from "../domain/split.ts";
import type { Shop } from "../state/shop.ts";
import { el, put } from "./el.ts";
import { FREE, many, share, size, trouble, usd } from "./lines.ts";

const LIMIT = MAX_PARCEL - 340 * 1024;
const SAY = { sealing: "Packing the files", file: "Say yes in the app: the files", listing: "Say yes in the app: the set" } as const;

export class PostPage {
  readonly el = el("main", { class: "post" });
  private shop: Shop;
  private files: File_[] = [];
  private picture = "";
  private text = { title: "", what: "", by: "", bill: "", cost: "" };
  private people = 10;
  private shows = el("div", { class: "split" });
  private foot = el("div", { "aria-live": "polite" });
  private count = el("output", {});
  private box = el("div", { class: "drop" });
  private done: (id: number) => void;

  constructor(shop: Shop, name: string, back: () => void, done: (id: number) => void) {
    this.shop = shop;
    this.done = done;
    this.text.by = name;
    const field = (key: keyof typeof this.text, label: string, hint: string, max: number, mode = "text") => el("div", { class: "field" }, el("label", { for: `f-${key}` }, label),
      el("input", { id: `f-${key}`, placeholder: hint, maxlength: max, inputmode: mode, autocomplete: "off", value: this.text[key], oninput: (e) => { this.text[key] = (e.target as HTMLInputElement).value; this.update(); } }));
    const pick = (id: string, label: string, props: Record<string, string | boolean>, on: (list: File[]) => void) => el("label", { class: "pick" }, el("span", {}, label), el("input", { type: "file", id, ...props, onchange: (e) => on([...((e.target as HTMLInputElement).files ?? [])]) }));
    const step = (by: number) => () => { this.people = Math.min(500, Math.max(1, this.people + by)); this.update(); };
    this.el.append(
      el("header", { class: "top" }, el("button", { type: "button", class: "link", "data-key": "back", onclick: back }, "Back")),
      el("div", { class: "form" },
        el("h1", {}, "Post a set"),
        el("div", { class: "picks" }, pick("p-files", "Choose the files", { multiple: true }, (l) => void this.take(l)), pick("p-pic", "Choose a picture", { accept: "image/*" }, (l) => void this.look(l[0]))),
        this.box,
        el("p", {}, "The files stay up two weeks, and longer as people join. Anyone who gets them may use them in anything, but not sell them by themselves."),
        field("title", "Name", "Harbor boats", 48), field("what", "What’s in it", "24 boats for 3D games", 90), field("by", "Your name", "Mika", 24),
        field("cost", "What it cost you", "$42", 9, "decimal"), field("bill", "AI tools you paid for", "3D credits $28, coding agent $14", 200),
        el("div", { class: "step", role: "group", "aria-label": "People who cover it" }, el("span", {}, "Paid back by"), el("button", { type: "button", "aria-label": "Fewer", "data-key": "fewer", onclick: step(-1) }, "\u2212"), this.count, el("button", { type: "button", "aria-label": "More", "data-key": "more", onclick: step(1) }, "+"))),
      el("div", { class: "result" }, this.shows, this.foot));
    shop.posting.subscribe(() => this.update());
    this.update();
  }

  private plan(): { ask: bigint; first: number } | null { return plan(parseCash(this.text.cost) ?? 0n, this.people); }
  private total(): number { return this.files.reduce((a, f) => a + f.bytes.length, 0); }
  private why(): string | null {
    const c = parseCash(this.text.cost), t = this.text;
    if (this.files.length === 0) return "Add the files first.";
    if (this.total() > LIMIT) return `The files come to ${size(this.total())}. The most is ${size(LIMIT)}.`;
    if (!this.picture) return "Add a picture, so people see what they get.";
    if (!t.title.trim() || !t.what.trim() || !t.by.trim() || !t.bill.trim()) return "Fill in the four lines.";
    if (!c) return "Say what it cost you.";
    if (!this.plan()) return c / BigInt(this.people) > MAX_ASK ? `That’s over ${usd(MAX_ASK)} each. Split it by more people.` : `That’s under ${usd(MIN_ASK)} each. Split it by fewer people.`;
    return null;
  }
  update(): void {
    const plan = this.plan(), at = this.shop.posting.get(), why = this.why();
    this.count.textContent = many(this.people, "person", "people");
    put(this.box, this.picture ? el("img", { src: this.picture, alt: "The picture you chose" }) : null, this.files.length ? el("p", {}, `${many(this.files.length, "file")}, ${size(this.total())}`) : null);
    put(this.shows, plan ? el("p", { class: "big" }, share(plan.ask)) : el("h2", {}, `The first ${many(this.people, "person", "people")} pay you back`), el("p", {}, plan ? `from each of the first ${plan.first}, straight to you. Then the share falls for everyone, and at ${FREE} it’s free.` : `Then the share falls for everyone, and at ${FREE} it’s free.`));
    const busy = at.at === "sealing" || at.at === "file" || at.at === "listing";
    put(this.foot,
      at.at === "failed" ? el("p", { role: "alert" }, trouble(at.failure, at.sent)) : busy ? el("p", {}, "Keep your own copy too.") : el("p", {}, why ?? "Everyone can see the picture, the file names and your name. Post only what’s yours to give."),
      el("button", { type: "button", class: "go", "data-key": "act", disabled: busy || why !== null, onclick: () => void this.send() }, busy ? SAY[at.at] : "Post it"));
  }
  private async take(list: File[]): Promise<void> {
    this.files = await Promise.all(list.slice(0, 400).map(async (f) => ({ name: f.name.slice(0, 80), bytes: new Uint8Array(await f.arrayBuffer()) })));
    const first = list.find((f) => f.type.startsWith("image/"));
    if (first && !this.picture) await this.look(first);
    this.update();
  }
  /** Shrinks a picture until it travels lightly. */
  private async look(f: File | undefined): Promise<void> {
    if (!f) return;
    try {
      const b = await createImageBitmap(f);
      for (const w of [1400, 1000, 700]) {
        const k = Math.min(1, w / b.width), c = el("canvas", { width: Math.round(b.width * k), height: Math.round(b.height * k) });
        c.getContext("2d")!.drawImage(b, 0, 0, c.width, c.height);
        this.picture = c.toDataURL("image/webp", 0.82);
        if (!this.picture.startsWith("data:image/webp")) this.picture = c.toDataURL("image/jpeg", 0.82);
        if (this.picture.length < 280 * 1024) break;
      }
    } catch { this.picture = ""; }
    this.update();
  }
  private async send(): Promise<void> {
    const p = this.plan(), t = this.text;
    if (!p || this.why()) return;
    void this.shop.keepName(t.by.trim());
    const id = await this.shop.post({ title: t.title.trim(), what: t.what.trim(), by: t.by.trim(), bill: t.bill.trim(), ask: p.ask, first: p.first, picture: this.picture, files: this.files });
    if (id !== null) this.done(id);
  }
}
