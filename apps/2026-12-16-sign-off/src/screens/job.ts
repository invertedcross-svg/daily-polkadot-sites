// One job, for whoever opens it: the money panel with its one clock, whose move it is, the one
// main button, what the client gets (checklist, previews, files), the room in Chats, the history
// and the terms. The demo runs this same screen on the in-memory contract.

import { h, replace, toast, announce } from "../ui/dom.ts";
import { openSheet, type SheetRow } from "../ui/sheet.ts";
import { proofPanel, proofSkeleton } from "../ui/proof.ts";
import { readFile, watermark } from "../ui/art.ts";
import { DomChat } from "../ui/room.ts";
import { dollars, cash } from "../domain/money.ts";
import { when } from "../domain/clock.ts";
import { FILES_KEPT } from "../domain/job.ts";
import { jobHash } from "../domain/link.ts";
import type { FileItem } from "../domain/bundle.ts";
import { ChainError, NOT_SIGNED_IN, type Backend, type Files } from "../chain/types.ts";
import { APP_URL, openInApp, remind, timeout } from "../chain/host.ts";
import { callFor } from "../state/calls.ts";
import { loadView } from "../state/load.ts";
import { openFiles, openPreviews, sealDelivery, secretFor } from "../state/deliver.ts";
import type { KeyRing } from "../state/keys.ts";
import type { Act, JobView } from "../state/view.ts";
import { Bot } from "../worker/bot.ts";
import type { Ctx } from "../app.ts";
import type { Demo, Viewer } from "../demo.ts";

export interface JobOptions { id?: number; link?: Uint8Array | null; demo?: Demo }

const blobUrls: string[] = [];
const urlOf = (f: FileItem) => { const u = URL.createObjectURL(new Blob([f.bytes as BlobPart], { type: f.type })); blobUrls.push(u); return u; };
const kb = (n: number) => (n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(0)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

export class JobScreen {
  private backend: Backend | null = null;
  private files: Files | null = null;
  private keys: KeyRing;
  private id: number;
  private timer = 0;
  private off: (() => void) | null = null;
  private v: JobView | null = null;
  private previewCache = new Map<string, Promise<HTMLElement>>();
  private rooms = new Map<Viewer, { chat: DomChat; bot: Bot }>();
  private dead = false;
  private stats: string | null = null;

  constructor(private main: HTMLElement, private ctx: Ctx, private o: JobOptions) {
    this.keys = o.demo ? o.demo.keys : ctx.keys;
    this.id = o.demo ? o.demo.focus : o.id ?? 0;
  }

  private get demo() { return this.o.demo ?? null; }
  private get tz() { return this.demo ? this.demo.me.tz : undefined; }

  async start() {
    replace(this.main, h("section.page.job", h("div.job-grid", h("div.job-main", h("div.sk.sk-line"), h("div.sk.sk-title"), proofSkeleton()))));
    if (this.demo) {
      const d = this.demo;
      this.backend = d.chain;
      this.files = d.files;
      d.chain.as(d.me.addr);
      this.off = d.onChange(() => { this.id = d.focus; void this.refresh(true); });
    } else {
      try {
        this.backend = await this.ctx.reader();
      } catch {
        this.unreachable();
        return;
      }
      if (this.ctx.inHost) {
        // Reading never asks; the signer is connected in the background so "me" is known.
        void this.ctx.paseo().then((c) => { this.backend = c; void this.refresh(); }).catch(() => undefined);
        void this.ctx.bulletin().then((f) => { this.files = f; });
      }
      this.timer = window.setInterval(() => void this.refresh(), 20_000);
      window.addEventListener("sign-off:account", this.onAccount);
    }
    await this.refresh();
  }

  destroy() {
    this.dead = true;
    clearInterval(this.timer);
    this.off?.();
    window.removeEventListener("sign-off:account", this.onAccount);
    for (const u of blobUrls.splice(0)) URL.revokeObjectURL(u);
  }

  private onAccount = () => void this.refresh();

  private unreachable() {
    replace(this.main, h("section.page.error-page",
      h("p.eyebrow", "Paseo"),
      h("h1", "Paseo didn't answer"),
      h("p", "Sign Off reads each job from the Paseo test network, and it didn't respond just now. Nothing has changed with the job."),
      h("div.row", h("button.btn.primary", { type: "button", onclick: () => this.ctx.go(location.hash) }, "Try again"), h("a.btn.quiet", { href: "#demo" }, "See a sample job")),
    ));
  }

  private async refresh(fromDemo = false) {
    if (this.dead || !this.backend) return;
    let v: JobView | null;
    try {
      v = await loadView(this.backend, this.id, this.keys, this.tz, this.o.link ?? null);
    } catch {
      if (!this.v) this.unreachable();
      else toast("Couldn't reach Paseo. Showing the last known state.", "err");
      return;
    }
    if (this.dead) return;
    if (!v) {
      replace(this.main, h("section.page.error-page", h("p.eyebrow", "Job link"), h("h1", `There's no job ${this.id} on Paseo`), h("p", "The link may be for another network, or the job number was typed wrong."), h("div.row", h("a.btn.primary", { href: "#" }, "Go to the start"), h("a.btn.quiet", { href: "#demo" }, "See a sample job"))));
      return;
    }
    const changed = this.v && (this.v.job.phase !== v.job.phase || this.v.trail.length !== v.trail.length);
    if (v.role === "invitee" && this.stats === null) {
      try {
        const s = await this.backend.statsOf(v.job.freelancer);
        this.stats = s.paidJobs ? `${v.freelancer} has been paid for ${s.paidJobs} Sign Off job${s.paidJobs === 1 ? "" : "s"}${s.refundedJobs ? `; ${s.refundedJobs} went back to the client` : ""}.` : `This is ${v.freelancer}'s first Sign Off job.`;
      } catch { this.stats = ""; }
    }
    this.v = v;
    this.render(v);
    if (changed) announce(v.status);
    if (this.demo || fromDemo) void this.tickRoom();
  }

  // ---------------------------------------------------------------- render

  private render(v: JobView) {
    const now = this.backend!.now();
    const scrollY = window.scrollY;
    const j = v.job;
    const words = v.words;
    const badge = (p: number) => h("span.badge", { dataset: { person: String(p) } }, v.personWords(p as 0));

    const head = h("header.job-head",
      h("p.eyebrow", words?.toOrg ? `For ${words.toOrg}` : `Job ${j.id}`),
      h("h1.job-title", v.title),
      words ? h("p.between",
        h("span.who", h("b", words.from), badge(v.people.freelancer)),
        h("span.arrow", { "aria-label": "for" }, "→"),
        h("span.who", h("b", words.to), j.client ? badge(v.people.client) : null),
      ) : null,
    );

    // Before he locks, the client sees what happens to his money in every case, above the button.
    const kick = j.kickoff;
    const lockLines = j.phase === "open" && v.role === "invitee"
      ? h("ul.lock-lines",
          h("li", `All ${dollars(j.amount)} comes back to you by itself if ${v.freelancer} misses ${when(j.deliverBy, this.tz)}.`),
          kick > 0n ? h("li", `${dollars(kick)} goes to ${v.freelancer} when the work arrives on time.`) : null,
          h("li", `${kick > 0n ? "The rest" : "It"} goes to ${v.freelancer} when you sign off, or after ${j.reviewDays} days with no answer. You can ask for changes ${j.rounds} time${j.rounds === 1 ? "" : "s"}.`),
        )
      : null;
    const status = h("div.status", { dataset: { tone: v.tone } },
      h("h2.status-line", v.status),
      lockLines ? lockLines : v.next ? h("p.status-next", v.next) : null,
      v.role === "invitee" && this.stats ? h("p.status-record", this.stats) : null,
    );

    const reviewing = v.role === "client" && j.phase === "delivered";
    const body = h("section.page.job", { dataset: { tone: v.tone } },
      this.demo ? this.demoBar() : null,
      h("div.job-grid",
        h("div.job-main",
          head,
          // The client reviewing a delivery sees the work before the money and the button to pay.
          ...(reviewing
            ? [status, this.deliverable(v, now), proofPanel(v, now), this.actionBar(v)]
            : [...(lockLines ? [status, proofPanel(v, now)] : [proofPanel(v, now), status]),
              this.actionBar(v),
              j.phase === "open" && v.role === "freelancer" ? this.shareBlock(v) : null,
              this.deliverable(v, now)]),
        ),
        h("aside.job-side",
          this.roomBlock(v),
          this.historyBlock(v),
          this.termsBlock(v),
        ),
      ),
    );
    replace(this.main, body);
    window.scrollTo({ top: scrollY });
  }

  private demoBar(): HTMLElement {
    const d = this.demo!;
    const nxt = d.next();
    const viewers: Viewer[] = ["ana", "marco"];
    const jobs = d.viewer === "ana" && d.menu >= 0 ? [{ id: d.logo, name: "Roastery logo" }, { id: d.menu, name: "Menu board" }] : [];
    return h("div.demo-bar", { role: "region", "aria-label": "Demo controls" },
      h("div.demo-row",
        h("p.demo-when", h("span.demo-tag", "Demo"), ` ${when(d.now(), d.me.tz)} in ${d.me.city}`),
        h("a.btn.small.quiet", { href: location.hash === "#demo=start" ? "#demo" : "#demo=start" }, "Start over"),
      ),
      h("div.demo-row.jobs",
        h("div.seg-ctl", { role: "group", "aria-label": "View as" }, viewers.map((w) => h("button", {
          type: "button", "aria-pressed": String(d.viewer === w), "data-focus": `view-${w}`,
          onclick: () => { d.setViewer(w); this.id = d.focus; void this.refresh(true); },
        }, w === "ana" ? "Ana" : "Marco"))),
        jobs.length ? h("div.demo-row", { role: "group", "aria-label": "Ana's jobs" }, jobs.map((x) => h("button.chip", {
          type: "button", "aria-pressed": String(d.focus === x.id), onclick: () => { d.focus = x.id; this.id = x.id; void this.refresh(true); },
        }, x.name))) : null,
        nxt ? h("button.btn.small.ink.demo-skip", { type: "button", "data-focus": "skip", onclick: async (e: Event) => {
          (e.currentTarget as HTMLButtonElement).disabled = true;
          await d.skip();
          this.id = d.focus;
          await this.refresh(true);
          announce(`Skipped to ${when(d.now(), d.me.tz)}.`);
        } }, `Skip ahead: ${nxt.label}`) : h("p.demo-end", "That's the whole week."),
      ),
    );
  }

  private actionBar(v: JobView): HTMLElement | null {
    if (!v.acts.length) return null;
    const live = !!this.demo || this.ctx.inHost;
    if (!live && v.acts.some((a) => a.signs)) {
      const link = this.shareUrl(v);
      return h("div.actionbar.outside",
        h("p", "To act on this job, open the link in the Polkadot app. On the web it's read-only."),
        h("div.row", link ? h("button.btn.primary", { type: "button", onclick: () => void this.copy(link) }, "Copy the link") : null, h("a.btn.quiet", { href: "#how" }, "How it works")),
      );
    }
    const [first, ...rest] = v.acts;
    const btn = (a: Act, cls: string) => h(`button.btn.${cls}` as "button", { type: "button", "data-focus": `act-${a.id}`, onclick: () => void this.act(a) }, a.title);
    return h("div.actionbar",
      btn(first, first.danger ? "danger" : first.primary ? "primary" : "default"),
      rest.length ? h("div.actions-more", rest.map((a) => btn(a, a.danger ? "quiet.danger-text" : "quiet"))) : null,
    );
  }

  private shareUrl(v: JobView): string | null {
    const link = this.o.link ?? null;
    if (this.demo) return `${APP_URL}${jobHash(v.job.id, this.demo.link(v.job.id))}`;
    return link ? `${APP_URL}${jobHash(v.job.id, link)}` : null;
  }

  private async copy(text: string, what = "link") {
    try { await navigator.clipboard.writeText(text); toast(`${what[0].toUpperCase()}${what.slice(1)} copied`, "ok"); } catch { toast(`Couldn't copy. Select the ${what} and copy it.`, "err"); }
  }

  private shareBlock(v: JobView): HTMLElement {
    const url = this.shareUrl(v);
    return h("section.card.share",
      h("h2", `Send ${v.client} the link`),
      h("p", "The link is the only way to read this job and lock its money: its words are sealed on Paseo, and only the link opens them. Send it the way you already talk, Instagram or WhatsApp."),
      url ? h("input.link-field", { type: "text", readOnly: true, value: url, "aria-label": "The job's link", onfocus: (e: Event) => (e.target as HTMLInputElement).select() }) : h("p.muted", "Open the job from the link you saved to copy it again."),
      url ? h("div.row",
        h("button.btn.primary", { type: "button", onclick: () => void this.copy(url) }, "Copy the link"),
        typeof navigator.share === "function" ? h("button.btn.quiet", { type: "button", onclick: () => void navigator.share({ title: v.title, text: `${v.title}: lock ${dollars(v.job.amount)} in Sign Off`, url }).catch(() => undefined) }, "Share") : null,
      ) : null,
    );
  }

  private deliverable(v: JobView, now: number): HTMLElement {
    const j = v.job;
    const flagged = j.flaggedItem;
    const checklist = h("ol.checklist", v.checklist.map((line, n) => h("li", { dataset: { flagged: flagged === n + 1 ? "yes" : "no" } },
      h("span.tick", { "aria-hidden": "true" }), h("span", line), flagged === n + 1 ? h("span.flag-tag", " Missing") : null)));
    const filesUntil = j.deliveredAt + FILES_KEPT;
    let files: HTMLElement | null = null;
    if (j.previewCid) {
      files = h("div.files", h("p.muted", "Loading the previews…"));
      void this.fillPreviews(files, v, now, filesUntil);
    } else if (j.phase !== "cancelled") {
      files = h("div.files.empty", h("p", j.client ? `Nothing delivered yet. Previews appear here the moment ${v.role === "freelancer" ? "you deliver" : `${v.freelancer} delivers`}.` : "Previews appear here once the work is delivered."));
    }
    return h("section.card.deliverable",
      h("h2", v.role === "freelancer" ? `What ${v.client} gets` : "What you get"),
      checklist,
      v.words?.note ? h("p.note", v.words.note) : null,
      files,
    );
  }

  private async fillPreviews(box: HTMLElement, v: JobView, now: number, filesUntil: number) {
    const j = v.job;
    const link = this.o.link ?? (this.demo ? this.demo.link(j.id) : await this.keys.link(j.id));
    if (!link) { replace(box, h("p.muted", "This device doesn't hold the job's link, so the previews can't be opened here.")); return; }
    if (!this.files) { replace(box, h("p.muted", "Previews and files open in the Polkadot app, which reads them from Bulletin.")); return; }
    const key = `${j.previewCid}|${j.key ?? ""}|${j.filesCid}|${now > filesUntil}`;
    let p = this.previewCache.get(key);
    if (!p) {
      p = this.buildPreviews(v, link, now, filesUntil);
      this.previewCache.set(key, p);
      p.catch(() => this.previewCache.delete(key));
    }
    try {
      const el = await p;
      if (box.isConnected) box.replaceWith(el);
    } catch (e) {
      replace(box, h("p.muted", e instanceof ChainError ? e.message : "The previews couldn't be opened."), h("button.btn.small.quiet", { type: "button", onclick: () => { this.previewCache.clear(); void this.refresh(); } }, "Try again"));
    }
  }

  private async buildPreviews(v: JobView, link: Uint8Array, now: number, filesUntil: number): Promise<HTMLElement> {
    const j = v.job;
    const pv = await openPreviews(this.files!, link, j.previewCid);
    if (!pv) throw new ChainError("These previews don't open with this link. Ask for the whole link again.", "BadLink");
    const grid = h("ul.previews", pv.images.map((img) => {
      const url = urlOf(img);
      return h("li", h("button.preview", { type: "button", "aria-label": `Open ${img.name}`, onclick: () => this.enlarge(url, img.name) }, h("img", { src: url, alt: img.name.replace(/[-_]proof\.\w+$|\.\w+$/g, "").replace(/[-_]/g, " "), loading: "lazy", width: 400, height: 400 })));
    }));
    const listing = h("ul.file-list", pv.listing.map((f) => h("li", h("span.file-name", f.name), h("span.file-size", kb(f.size)))));
    let unlock: HTMLElement;
    if (j.key) {
      const gone = now > filesUntil;
      unlock = h("div.unlock.open",
        h("p", gone ? "Bulletin may no longer hold these files." : `Unlocked. Download them by ${when(filesUntil, this.tz)}.`),
        h("button.btn.primary.small", { type: "button", "data-focus": "download", onclick: (e: Event) => void this.download(v, link, e.currentTarget as HTMLElement) }, "Download the files"),
      );
    } else {
      unlock = h("p.unlock.locked", h("span.lock", { "aria-hidden": "true" }), ` Full files are sealed with ${v.role === "freelancer" ? "your" : `${v.freelancer}'s`} key. They unlock when ${v.role === "freelancer" ? "you collect" : `${v.freelancer} collects`} ${dollars(j.amount - j.kickoff)}.${v.role === "freelancer" ? ` ${v.client} sees only the previews until then, so make sure they match the full files.` : " No contract can check that they match the previews, so check the previews and the checklist before you sign off."}`);
    }
    return h("div.files", h("h3", `Previews${j.isFix ? " of the fix" : ""}`), grid, h("h3", "Full files"), listing, unlock);
  }

  private enlarge(url: string, name: string) {
    const close = h("button.icon-btn.sheet-close", { type: "button", "aria-label": "Close" }, "×");
    const dlg = h("dialog.lightbox", { "aria-label": name }, close, h("img", { src: url, alt: name }));
    const done = () => { dlg.close(); dlg.remove(); };
    close.addEventListener("click", done);
    dlg.addEventListener("click", (e) => { if (e.target === dlg) done(); });
    dlg.addEventListener("close", () => dlg.remove());
    document.body.append(dlg);
    dlg.showModal();
  }

  private async download(v: JobView, link: Uint8Array, btn: HTMLElement) {
    const j = v.job;
    btn.setAttribute("aria-busy", "true");
    try {
      const items = await openFiles(this.files!, link, j.key!, j.filesCid);
      if (!items) throw new ChainError("The published key didn't open these files.", "BadKey");
      const list = h("ul.downloads", items.map((f) => h("li", h("a.btn.small.quiet", { href: urlOf(f), download: f.name }, `Save ${f.name}`), h("span.file-size", kb(f.bytes.length)))));
      btn.replaceWith(list);
      toast(`${items.length} file${items.length === 1 ? "" : "s"} unlocked`, "ok");
    } catch (e) {
      toast(e instanceof ChainError ? e.message : "The files couldn't be fetched. Try again in a minute.", "err");
    } finally { btn.removeAttribute("aria-busy"); }
  }

  private roomBlock(v: JobView): HTMLElement {
    if (this.demo) {
      const room = this.room(this.demo.viewer);
      room.chat.show(v.job.id);
      return h("section.card.room-card",
        h("h2", "The job's room"),
        h("p.muted", `In the Polkadot app this room is in ${this.demo.me.name.split(" ")[0]}'s Chats. Here it's a replay run by the same bot code, and its buttons act on the demo contract.`),
        room.chat.el,
      );
    }
    return h("section.card.room-card",
      h("h2", "In Chats"),
      this.ctx.inHost
        ? h("p", `Sign Off keeps a room for this job in your Chats. It posts when it's your move, reminds you before a clock runs out, answers questions, and has the same buttons as this page.`)
        : h("p", "In the Polkadot app, each job gets a room in Chats that posts when it's your move and has the same buttons as this page."),
      v.role !== "visitor" && this.ctx.inHost ? h("button.btn.small.room-open", { type: "button", onclick: () => void this.openRoom(v) }, "Open the room") : null,
      v.role !== "visitor" && this.ctx.inHost ? h("button.btn.small.quiet", { type: "button", onclick: () => void this.remindMe(v) }, "Remind me before the clock runs out") : null,
    );
  }

  /** Takes them to Chats, where the job's room is; says where to look if the app can't be asked to. */
  private async openRoom(v: JobView): Promise<void> {
    const ok = await openInApp("polkadotapp://chats");
    if (!ok) toast(`Open Chats in the app. The room is called "${v.title}".`, "ok");
  }

  private room(w: Viewer) {
    let r = this.rooms.get(w);
    if (!r) {
      const d = this.demo!;
      const chat = new DomChat(w === "ana" ? "Ana" : "Marco");
      const mem = new Map<string, string>();
      const bot = new Bot({
        chat, backend: d.chain, keys: d.keys, icon: "icon.png",
        store: { get: async <T>(k: string) => (mem.has(k) ? (JSON.parse(mem.get(k)!) as T) : null), set: async (k, val) => { mem.set(k, JSON.stringify(val)); } },
        tz: d.me.tz, nick: () => d.me.name,
        openPage: async () => { document.querySelector(".job-main")?.scrollIntoView({ behavior: "smooth", block: "start" }); },
        // The worker schedules these quietly in the app; the demo has no notifications to show.
        remind: async () => undefined,
        approveLine: "Demo: in the Polkadot app, this is where you'd approve it.",
      });
      chat.onPress = (a) => {
        this.pressing++;
        void bot.onAction(a).finally(() => { this.pressing--; void this.refresh(true); });
      };
      r = { chat, bot };
      this.rooms.set(w, r);
      void bot.start();
    }
    return r;
  }

  private ticking = false;
  private pressing = 0;
  private tickAgain = false;
  private async tickRoom() {
    if (!this.demo || this.pressing) return;
    if (this.ticking) { this.tickAgain = true; return; }
    this.ticking = true;
    try {
      do {
        this.tickAgain = false;
        await this.room(this.demo.viewer).bot.tick();
      } while (this.tickAgain);
    } finally { this.ticking = false; }
  }

  private historyBlock(v: JobView): HTMLElement {
    const rows = [...v.trail].reverse();
    return h("section.card.history",
      h("h2", "History"),
      rows.length ? h("ol.trail", rows.map((r) => h("li", h("span.trail-text", r.text), h("span.trail-meta", h("time", r.when), h("span.block", ` · block ${r.block.toLocaleString("en-GB")}`))))) : h("p.muted", "Nothing yet."),
      h("p.muted.small", this.demo ? "Each line is a step the contract recorded, with its block." : "Each line is a step the contract recorded on Paseo, with its block."),
    );
  }

  private termsBlock(v: JobView): HTMLElement {
    const j = v.job;
    const tz = this.tz;
    const row = (k: string, val: string) => [h("dt", k), h("dd", val)];
    return h("section.card.terms",
      h("h2", "Terms"),
      h("dl.terms-list",
        row("Amount", `${dollars(j.amount)} (${cash(j.amount)})`),
        row("Kickoff", j.kickoff > 0n ? `${dollars(j.kickoff)}, paid on an on-time delivery` : "None"),
        row("Delivery by", when(j.deliverBy, tz)),
        row("Changes", `${j.roundsUsed} of ${j.rounds} round${j.rounds === 1 ? "" : "s"} used`),
        row("Review", `${j.reviewDays} days after each delivery`),
        row("Turnaround", `${j.turnaroundDays} day${j.turnaroundDays === 1 ? "" : "s"} for changes or a fix`),
        row("Who can lock", j.peopleOnly ? "Verified people only" : "Anyone with the link"),
      ),
      h("p.muted.small", "Held by the Sign Off contract on Paseo Asset Hub. Nobody, including us, can move it except by these terms. On Paseo it holds test CASH."),
    );
  }

  // ---------------------------------------------------------------- acting

  private async act(a: Act) {
    const v = this.v;
    if (!v) return;
    switch (a.id) {
      case "share": { const u = this.shareUrl(v); if (u) await this.copy(u); return; }
      case "deliver": return this.deliverSheet(v);
      case "remind": return this.remindMe(v);
      case "files": document.querySelector<HTMLElement>("[data-focus=download]")?.click(); return;
      case "reshare": return this.reshareSheet(v);
      default: return this.signSheet(v, a);
    }
  }

  private async remindMe(v: JobView) {
    const c = v.clock;
    if (!c || c.over) { toast("There's no clock running to remind you about.", "info"); return; }
    const at = Math.max(this.backend!.now() + 60, c.end - 86_400);
    if (this.demo) { toast(`Demo: the Polkadot app would remind you on ${when(at, this.tz)}`, "info"); return; }
    const id = await remind(`${v.title}: ${c.label}. ${c.then}`, at, `${APP_URL}#j=${v.job.id}`);
    toast(id === null ? "The Polkadot app didn't set the reminder." : `Reminder set for ${when(at)}`, id === null ? "err" : "ok");
  }

  private async backendToSend(): Promise<Backend> {
    if (this.demo) return this.demo.chain;
    const c = await this.ctx.paseo();
    this.backend = c;
    // The app may still be handing over Sign Off's account after its approval prompts: ask once more.
    if (!c.me() && this.ctx.session) await timeout(this.ctx.session.retry(), 15_000, null);
    if (!c.me()) throw new ChainError(NOT_SIGNED_IN, "NoAccount", true);
    return c;
  }

  private rowsFor(v: JobView, a: Act): SheetRow[] {
    const rows: SheetRow[] = [];
    if (a.money) {
      const to = a.id === "lock" ? "The Sign Off contract (held by its rules)" : a.id === "reclaim" ? "You" : a.id === "signOff" ? `${v.freelancer}, when ${v.freelancer} collects` : "You";
      rows.push({ label: "Amount", value: `${dollars(a.money)} · ${cash(a.money)}`, strong: true }, { label: "Goes to", value: to });
    }
    rows.push({ label: "Network", value: this.demo ? "Demo: nothing is signed or sent" : "Paseo Asset Hub, the fee comes from the app's allowance" });
    if (a.id === "lock") rows.push({ label: "Public on Paseo", value: "That you locked job " + v.job.id + ". Its words and your name stay sealed." });
    if (a.id === "collect") rows.push({ label: "Public on Paseo", value: "Your key, which unlocks the files for the link holders" });
    return rows;
  }

  /** Which account a lock pays from and what it holds: in the Polkadot app that's the account the app keeps for Sign Off, not the person's main account. */
  private payingFrom(amount: bigint): HTMLElement {
    const box = h("div.pay-from", { "aria-live": "polite" }, h("p.hint", "Checking the account Sign Off pays from…"));
    void (async () => {
      try {
        const c = await this.ctx.paseo();
        const addr = c.address();
        if (!addr) {
          const s = this.ctx.session;
          replace(box, h("p.hint", s
            ? "The Polkadot app hasn't handed over the account it keeps for Sign Off yet. If it asked you to approve something, approve it, then try again."
            : "Open this page in the Polkadot app to see the account Sign Off pays from."),
            s ? h("button.btn.small.quiet", { type: "button", onclick: async (e: Event) => {
              (e.currentTarget as HTMLButtonElement).disabled = true;
              await timeout(s.retry(), 15_000, null);
              box.replaceWith(this.payingFrom(amount));
            } }, "Try again") : "");
          return;
        }
        const free = await c.balance();
        const short = free !== null && free < amount;
        replace(box,
          h("p.pay-from-line", "Paying from the account the Polkadot app keeps for Sign Off: ", h("code.addr", addr),
            free === null ? ". Its balance didn't load." : `, which holds ${cash(free)}.`),
          short ? h("p.pay-from-short", `That's less than the ${cash(amount)} to lock. Send test CASH (pUSD on Paseo Asset Hub) to this address first.`) : "",
          h("button.btn.small.quiet", { type: "button", onclick: () => void this.copy(addr, "address") }, "Copy the address"));
      } catch {
        replace(box, h("p.hint", "The account Sign Off pays from didn't load."));
      }
    })();
    return box;
  }

  private async signSheet(v: JobView, a: Act) {
    let item = 0;
    let nameInput: HTMLInputElement | null = null;
    let body: HTMLElement | undefined;
    if (a.id === "lock") {
      nameInput = h("input.field-input", { type: "text", id: "lock-name", maxLength: 60, autocomplete: "name", value: this.demo ? this.demo.me.name : this.ctx.session?.username ?? v.words?.to ?? "" });
      body = h("div.field", h("label", { htmlFor: "lock-name" }, `Your name, as ${v.freelancer} will see it`), nameInput, h("p.hint", "Sealed with the job's words: only the two of you can read it."));
    }
    if (a.money && a.id === "lock" && !this.demo) body = h("div", body ?? "", this.payingFrom(a.money));
    if (a.id === "flag") {
      body = h("fieldset.choices", h("legend", "Which line is missing?"), v.checklist.map((line, n) => h("label.choice",
        h("input", { type: "radio", name: "flag-item", value: String(n + 1), onchange: () => { item = n + 1; } }), h("span", line))));
    }
    await openSheet({
      title: a.title, lede: a.words, rows: this.rowsFor(v, a), body, confirm: a.title, demo: !!this.demo,
      tone: a.danger ? "danger" : "primary",
      note: this.demo ? undefined : a.id === "lock"
        ? "The Polkadot app may ask you to approve twice: once to let Sign Off take the CASH, then the lock itself. Nothing moves until you approve."
        : "The Polkadot app asks you to approve it. Nothing moves until you do.",
      run: async (status) => {
        if (a.id === "flag" && !item) throw new ChainError("Pick the checklist line that's missing.", "NoItem", true);
        const backend = await this.backendToSend();
        const call = await callFor(a.id, v, this.keys, {
          item, clientName: nameInput?.value.trim() || undefined,
          tz: this.demo ? this.demo.me.tz : Intl.DateTimeFormat().resolvedOptions().timeZone,
          link: this.o.link ?? (this.demo ? this.demo.link(v.job.id) : null),
        });
        const p = await backend.prepare(call);
        await backend.send(p, status);
      },
    });
    await this.refresh();
  }

  private fileField(id: string, label: string, hint: string, accept?: string) {
    const input = h("input", { type: "file", id, multiple: true, ...(accept ? { accept } : {}) });
    const out = h("p.hint", { "aria-live": "polite" }, hint);
    input.addEventListener("change", () => {
      const fs = [...(input.files ?? [])];
      out.textContent = fs.length ? `${fs.length} file${fs.length === 1 ? "" : "s"}, ${kb(fs.reduce((n, f) => n + f.size, 0))}` : hint;
    });
    return { input, el: h("div.field", h("label", { htmlFor: id }, label), input, out) };
  }

  private async deliverSheet(v: JobView) {
    const j = v.job;
    const demo = this.demo;
    const full = this.fileField("deliver-files", "Full files", "Sealed on this device with your key. They unlock when you collect.");
    const prev = this.fileField("deliver-previews", "Preview images (optional)", "Made from your images if you leave this empty, with PROOF printed across.", "image/*");
    const body = demo
      ? h("p", "In the demo, Ana delivers sample artwork: previews with PROOF printed across, and the full files sealed with her key.")
      : h("div", full.el, prev.el);
    const rows: SheetRow[] = [
      ...(!j.kickoffPaid && j.kickoff > 0n ? [{ label: "Paid to you now", value: `${dollars(j.kickoff)} · ${cash(j.kickoff)}`, strong: true }] : []),
      { label: "Then", value: `${v.client} has ${j.reviewDays} days to review` },
      { label: "Stored on", value: demo ? "Demo: in memory" : "Bulletin, Paseo's file store, for about two weeks" },
    ];
    await openSheet({
      title: j.phase === "flagged" ? "Deliver the fix" : j.phase === "changes" ? "Deliver the changes" : "Deliver", rows, body, demo: !!demo,
      lede: `${v.client} sees the previews at once. The full files stay sealed until you collect.`,
      confirm: j.kickoffPaid || j.kickoff === 0n ? "Deliver" : `Deliver and get ${dollars(j.kickoff)}`,
      run: async (status) => {
        if (demo) {
          await demo.deliverFor(j.id);
          return;
        }
        const chosen = [...(full.input.files ?? [])];
        if (!chosen.length) throw new ChainError("Choose the files to deliver.", "NoFiles", true);
        const backend = await this.backendToSend();
        const files = await this.ctx.bulletin();
        const link = this.o.link ?? (await this.keys.link(j.id));
        if (!link) throw new ChainError("This device doesn't hold the job's link. Open the job from your link first.", "NoLink", true);
        status("Making previews on this device");
        const fullItems = await Promise.all(chosen.map(readFile));
        const previewSrc = [...(prev.input.files ?? [])];
        const previews = (await Promise.all((previewSrc.length ? previewSrc : chosen).map(watermark))).filter((x): x is FileItem => !!x);
        const secret = await secretFor(this.keys, j.id);
        const d = await sealDelivery(files, link, secret, previews, fullItems, status);
        const p = await backend.prepare({ fn: "deliver", id: j.id, ...d });
        await backend.send(p, status);
      },
    });
    await this.refresh();
  }

  private async reshareSheet(v: JobView) {
    const j = v.job;
    const full = this.fileField("reshare-files", "The same full files", "Sealed again with the key you already published.");
    await openSheet({
      title: "Share the files again", demo: !!this.demo, body: this.demo ? h("p", "In the demo the files are still stored.") : full.el,
      lede: `Bulletin keeps files for about two weeks. This uploads them again so ${v.client} can download them.`,
      confirm: "Share again",
      run: async (status) => {
        if (this.demo) throw new ChainError("In the demo the files are still stored, so there's nothing to share again.", "Demo", true);
        const chosen = [...(full.input.files ?? [])];
        if (!chosen.length) throw new ChainError("Choose the files to share.", "NoFiles", true);
        const backend = await this.backendToSend();
        const files = await this.ctx.bulletin();
        const link = this.o.link ?? (await this.keys.link(j.id));
        const secret = await this.keys.secret(j.id);
        if (!link || !secret) throw new ChainError("This device doesn't hold this job's keys. Share again from the device you delivered from.", "NoKeys", true);
        const d = await sealDelivery(files, link, secret, [], await Promise.all(chosen.map(readFile)), status);
        const p = await backend.prepare({ fn: "reshare", id: j.id, filesCid: d.filesCid });
        await backend.send(p, status);
      },
    });
    await this.refresh();
  }
}
