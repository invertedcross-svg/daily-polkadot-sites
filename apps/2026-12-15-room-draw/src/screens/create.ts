// Start a draw: the place, the rent, the rooms and when bids close, with a live floor plan
// beside the form. Can start from an Arrivals trip board.

import { h, replace, toast, announce } from "../ui/dom.ts";
import { plan, TAG_WORDS } from "../ui/plan.ts";
import { openSheet, pas } from "../ui/sheet.ts";
import * as money from "../domain/money.ts";
import { evenSplit, MAX_ROOMS, MIN_ROOMS } from "../domain/fair.ts";
import { ROOM_TAGS, LIMITS, checkMeta, deriveKeys, newKey, packMeta, packName, b64url, type Meta, type Room, type RoomTag } from "../domain/codec.ts";
import { gateAddress } from "../chain/gate.ts";
import { parseBoardRef, ARRIVALS_LABEL } from "../chain/arrivals.ts";
import { openSite } from "../chain/host.ts";
import type { Ctx } from "../app.ts";
import { when } from "./common.ts";

const DEADLINES = [
  { label: "Tomorrow", secs: 86400 },
  { label: "In 3 days", secs: 3 * 86400 },
  { label: "In a week", secs: 7 * 86400 },
] as const;
const REVEAL_WINDOW = 2 * 86400;

export class CreateScreen {
  private rooms: Room[] = [{ name: "", tags: [] }, { name: "", tags: [] }, { name: "", tags: [] }];
  private currency: money.Currency = "EUR";
  private rent = 0;
  private period: Meta["period"] = "month";
  private title = "";
  private name = "";
  private deadline = 3 * 86400;
  private arrivals: number | undefined;
  private preview!: HTMLElement;
  private roomList!: HTMLElement;
  private errors!: HTMLElement;

  constructor(private main: HTMLElement, private ctx: Ctx) {}
  destroy() {}

  async start() {
    this.name = (await this.ctx.store.get<string>("name")) ?? this.ctx.session?.username ?? "";
    const cur = h("select#currency", { "aria-label": "Currency", onchange: (e: Event) => { this.currency = (e.target as HTMLSelectElement).value as money.Currency; this.readRent(); this.paint(); } },
      money.CURRENCIES.map((c) => h("option", { value: c, selected: c === this.currency }, c)));
    const rent = h("input#rent", { type: "text", inputMode: "decimal", autocomplete: "off", placeholder: "2400", required: true,
      oninput: () => { this.readRent(); this.paint(); } });
    const period = h("select#period", { "aria-label": "Rent period", onchange: (e: Event) => { this.period = (e.target as HTMLSelectElement).value as Meta["period"]; this.paint(); } },
      h("option", { value: "month" }, "a month"), h("option", { value: "week" }, "a week"), h("option", { value: "stay" }, "for the whole stay"));
    const title = h("input#title", { type: "text", maxLength: LIMITS.title, placeholder: "Flat on Calle Verdi", autocomplete: "off", required: true,
      oninput: (e: Event) => { this.title = (e.target as HTMLInputElement).value; this.paint(); } });
    const me = h("input#myname", { type: "text", maxLength: LIMITS.name, value: this.name, autocomplete: "nickname", required: true,
      oninput: (e: Event) => { this.name = (e.target as HTMLInputElement).value; } });

    const custom = h("input#deadline-custom", { type: "datetime-local", "aria-label": "Pick a date and time",
      onchange: (e: Event) => {
        const t = Date.parse((e.target as HTMLInputElement).value);
        if (Number.isFinite(t)) { this.deadline = Math.round(t / 1000 - Date.now() / 1000); this.paint(); }
      } });
    const deadlines = h("div.chips", { role: "radiogroup", "aria-labelledby": "deadline-l" },
      DEADLINES.map((d) => h("label.chip", h("input", { type: "radio", name: "deadline", value: String(d.secs), checked: d.secs === this.deadline,
        onchange: () => { this.deadline = d.secs; custom.value = ""; this.paint(); } }), h("span", d.label))),
      h("label.chip", h("input", { type: "radio", name: "deadline", value: "custom", onchange: () => custom.focus() }), h("span", "Pick a time")),
    );

    this.roomList = h("ol.room-edit");
    this.errors = h("div.form-errors", { role: "alert" });
    this.preview = h("div.create-preview");

    const tripInput = h("input#trip", { type: "text", inputMode: "url", placeholder: "Board link or number", autocomplete: "off" });
    const tripNote = h("p.hint", { "aria-live": "polite" }, "Paste the link of an Arrivals board.");
    const tripBtn = h("button.btn.ghost", { type: "button" }, "Use this board");
    tripBtn.addEventListener("click", async () => {
      const id = parseBoardRef(tripInput.value);
      if (!id) { tripNote.textContent = "That isn't an Arrivals board link. It ends in #b= and a number."; return; }
      tripBtn.disabled = true;
      tripNote.textContent = "Reading the board on Paseo…";
      try {
        const chain = await this.ctx.reader();
        const b = await chain.arrivalsBoard(id);
        if (!b) { tripNote.textContent = "Couldn't read that board. Check the number and try again."; return; }
        this.arrivals = id;
        this.title = [b.title, b.place].filter(Boolean).join(", ").slice(0, LIMITS.title);
        title.value = this.title;
        const n = Math.min(MAX_ROOMS, Math.max(MIN_ROOMS, b.people.length || this.rooms.length));
        while (this.rooms.length < n) this.rooms.push({ name: "", tags: [] });
        this.rooms.length = n;
        this.period = "stay";
        period.value = "stay";
        if (b.firstArrival && b.firstArrival - 86400 > Date.now() / 1000 + 3600) {
          this.deadline = Math.round(b.firstArrival - 86400 - Date.now() / 1000);
          custom.value = new Date((Math.floor(Date.now() / 1000) + this.deadline) * 1000 - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
          (deadlines.querySelector('input[value="custom"]') as HTMLInputElement).checked = true;
        }
        tripNote.textContent = `Using “${b.title}”: ${b.people.length} ${b.people.length === 1 ? "person" : "people"}${b.firstArrival ? `, first arrival ${when(b.firstArrival)}` : ""}. Bids close the day before.`;
        this.renderRooms();
        this.paint();
      } catch (e) {
        tripNote.textContent = e instanceof Error ? e.message : "Couldn't reach Paseo.";
      } finally { tripBtn.disabled = false; }
    });

    const form = h("form.create-form", { novalidate: true, onsubmit: (e: Event) => { e.preventDefault(); void this.review(); } },
      h("header.page-head", h("p.eyebrow", "New draw"), h("h1.display.small", "Set up the flat")),
      this.ctx.inHost ? null : h("p.notice", "You can fill this in here, but starting a draw needs the Polkadot app, where you sign with your account. ", h("a", { href: "#demo" }, "Try the demo instead.")),
      h("details.trip-start",
        h("summary", "Start from an Arrivals trip board"),
        h("div.trip-body", h("label", { htmlFor: "trip" }, "Arrivals board"), h("div.row.tight", tripInput, tripBtn), tripNote,
          h("p.hint", "Don't have one? ", h("button.link", { type: "button", onclick: () => void openSite(ARRIVALS_LABEL) }, "Arrivals"), " is where a group says when each person gets there."))),
      field("title", "Name of the place", title, "Everyone in the draw sees this."),
      h("div.field",
        h("label", { htmlFor: "rent" }, "Total rent"),
        h("div.rent-row", cur, rent, period),
        h("p.hint#rent-hint", "The whole amount, for all rooms together. Nothing is paid through Room Draw."),
      ),
      h("fieldset.field.rooms-field",
        h("legend", "Rooms"),
        h("p.hint", "Name each room so everyone knows which is which. Size and features are optional but help people bid."),
        this.roomList,
        h("button.btn.ghost.add-room", { type: "button", onclick: () => { if (this.rooms.length < MAX_ROOMS) { this.rooms.push({ name: "", tags: [] }); this.renderRooms(true); this.paint(); } } }, "+ Add a room"),
      ),
      h("fieldset.field",
        h("legend#deadline-l", "Bids close"),
        deadlines, custom,
        h("p.hint", "After the last bid is sealed, everyone has two days to reveal theirs."),
      ),
      field("myname", "Your name", me, "Shown to the group, encrypted like everything else."),
      this.errors,
      h("div.form-actions", h("button.btn.primary.big", { type: "submit", "data-act": "review-create" }, "Review and start")),
    );

    replace(this.main, h("div.page.create", form, h("aside.create-aside", { "aria-label": "Preview" }, this.preview)));
    this.renderRooms();
    this.paint();
  }

  private readRent() {
    const el = document.getElementById("rent") as HTMLInputElement | null;
    this.rent = el ? money.parse(el.value, this.currency) ?? 0 : 0;
  }

  private renderRooms(focusLast = false) {
    replace(this.roomList, this.rooms.map((r, i) => {
      const name = h("input", { type: "text", maxLength: LIMITS.roomName, value: r.name, placeholder: ["Big room", "Middle room", "Small room", "Attic", "Back room", "Corner room", "Loft", "Den"][i], "aria-label": `Room ${i + 1} name`,
        oninput: (e: Event) => { r.name = (e.target as HTMLInputElement).value; this.paint(); } });
      const size = h("input.size", { type: "number", min: "1", max: "200", inputMode: "numeric", value: r.size ? String(r.size) : "", placeholder: "m²", "aria-label": `Room ${i + 1} size in square metres`,
        oninput: (e: Event) => { const v = Number((e.target as HTMLInputElement).value); if (v > 0) r.size = Math.min(200, Math.round(v)); else delete r.size; this.paint(); } });
      const tags = h("div.tag-row", { role: "group", "aria-label": `Room ${i + 1} features` },
        ROOM_TAGS.map((t: RoomTag) => h("button.tag", { type: "button", "aria-pressed": String(r.tags.includes(t)),
          onclick: (e: Event) => {
            r.tags = r.tags.includes(t) ? r.tags.filter((x) => x !== t) : [...r.tags, t];
            (e.currentTarget as HTMLElement).setAttribute("aria-pressed", String(r.tags.includes(t)));
            this.paint();
          } }, TAG_WORDS[t])));
      const remove = this.rooms.length > MIN_ROOMS
        ? h("button.icon-btn", { type: "button", "aria-label": `Remove room ${i + 1}`, onclick: () => { this.rooms.splice(i, 1); this.renderRooms(); this.paint(); announce(`Room removed. ${this.rooms.length} rooms.`); } }, "×")
        : null;
      return h("li.room-card", { class: `t${i % 8}` }, h("span.swatch", { "aria-hidden": "true" }, `R${i + 1}`), h("div.room-fields", h("div.row.tight", name, size, remove), tags));
    }));
    if (focusLast) (this.roomList.lastElementChild?.querySelector("input") as HTMLInputElement | null)?.focus();
  }

  private meta(): Meta {
    const m: Meta = {
      title: this.title.trim(), currency: this.currency, rent: this.rent, period: this.period,
      rooms: this.rooms.map((r, i) => ({ ...r, name: r.name.trim() || ["Big room", "Middle room", "Small room", "Attic", "Back room", "Corner room", "Loft", "Den"][i]! })),
    };
    if (this.arrivals) m.arrivals = this.arrivals;
    return m;
  }

  private paint() {
    const m = this.meta();
    const n = m.rooms.length;
    const even = this.rent > 0 ? evenSplit(this.rent, n) : null;
    const per = { month: "a month", week: "a week", stay: "in total" }[this.period];
    replace(this.preview,
      h("p.eyebrow", "Preview"),
      h("h2.preview-title", m.title || "Your place"),
      plan({ rooms: m.rooms, values: even ? even.map((v) => money.fmt(v, this.currency, { whole: true })) : undefined, label: `Floor plan preview with ${n} rooms` }),
      h("p.preview-note", even
        ? `An even split would be ${money.fmt(even[0]!, this.currency, { whole: true })} ${per} each. People will bid from there.`
        : "Enter the rent to see an even split."),
      h("p.preview-note", `Bids close ${when(Math.floor(Date.now() / 1000) + this.deadline)}.`),
    );
  }

  private async review() {
    this.readRent();
    const m = this.meta();
    const problems = checkMeta(m);
    if (!this.name.trim()) problems.push("Add your name so the group knows who started the draw.");
    if (this.deadline < 15 * 60 || this.deadline > 30 * 86400) problems.push("Pick a closing time between 15 minutes and 30 days from now.");
    replace(this.errors, problems.length ? h("ul", problems.map((p) => h("li", p))) : null);
    if (problems.length) { this.errors.scrollIntoView({ block: "center", behavior: "smooth" }); return; }

    let chain;
    try { chain = await this.ctx.paseo(); }
    catch (e) { toast(e instanceof Error ? e.message : "Couldn't reach Paseo.", "err"); return; }
    const me = chain.me();
    if (!me) { toast("Open Room Draw in the Polkadot app and sign in to start a draw.", "err", 6000); return; }

    const key = newKey();
    const keys = await deriveKeys(key);
    const gate = await gateAddress(keys.gatePrivateKey);
    const sealBy = chain.now() + this.deadline;
    const call = { fn: "create" as const, gate, rooms: m.rooms.length, sealBy, revealWindow: REVEAL_WINDOW, meta: await packMeta(keys, m), name: await packName(keys, me, this.name) };
    let prepared;
    try { prepared = await chain.prepare(call); }
    catch (e) { toast(e instanceof Error ? e.message : "Paseo turned it down.", "err", 6000); return; }

    const before = new Set(await chain.drawsOf(me).catch(() => [] as number[]));
    const ok = await openSheet({
      title: "Start this draw",
      lede: "This puts the draw on Paseo. Only people with the invite link can read it.",
      rows: [
        { label: "Place", value: m.title },
        { label: "Rent", value: `${money.fmt(m.rent, m.currency)} ${{ month: "a month", week: "a week", stay: "in total" }[m.period]}` },
        { label: "Rooms", value: m.rooms.map((r) => r.name).join(", ") },
        { label: "Bids close", value: when(sealBy) },
        { label: "Storage deposit", value: `up to ${pas(prepared.deposit)} (test tokens)` },
      ],
      note: "Your name, the rooms and every bid are encrypted with a key in the invite link. Paseo stores only the scrambled bytes.",
      confirm: "Start the draw",
      run: async (status) => { await chain.send(prepared, status); },
    });
    if (!ok) return;
    await this.ctx.store.set("name", this.name.trim());
    const after = await chain.drawsOf(me);
    const id = after.filter((x) => !before.has(x)).sort((a, b) => b - a)[0] ?? Math.max(...after);
    const k = b64url(key);
    await this.ctx.save({ id, k, title: m.title, at: Date.now() });
    toast("Draw started. Now send the invite link.", "ok");
    this.ctx.go(`#d=${id}&k=${k}`);
  }
}

function field(id: string, label: string, input: HTMLElement, hint?: string) {
  return h("div.field", h("label", { htmlFor: id }, label), input, hint ? h("p.hint", hint) : null);
}
