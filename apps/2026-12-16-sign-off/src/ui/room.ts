// The job's room in Chats, drawn on the page for the demo. It runs the real chat worker
// (src/worker/bot.ts) against the demo contract, so what you see and press here is exactly what
// the Polkadot app's room says and does. One DomChat holds every room of one person and shows one.

import type { ChatLike, Payload, Received } from "../worker/bot.ts";
import { roomSource } from "../worker/logic.ts";
import { h, replace } from "./dom.ts";

interface Msg { id: string; text: string; actions: { actionId: string; title: string }[]; mine: boolean; used: boolean }
interface Room { name: string; msgs: Msg[] }

export class DomChat implements ChatLike {
  private rooms = new Map<string, Room>();
  private shown = "";
  private n = 0;
  readonly el: HTMLElement;
  private list: HTMLElement;
  private title: HTMLElement;
  private input: HTMLInputElement;
  onPress: ((r: Received) => void) | null = null;

  constructor(who: string) {
    this.list = h("ol.room-list", { "aria-live": "polite", "aria-relevant": "additions" });
    this.title = h("p.room-name", "Sign Off");
    this.input = h("input.room-input", { type: "text", placeholder: "Ask about this job", "aria-label": "Message the room", autocomplete: "off", maxLength: 200 });
    const form = h("form.room-form", this.input, h("button.room-send", { type: "submit", "aria-label": "Send" }, "↑"));
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const text = this.input.value.trim();
      const room = this.rooms.get(this.shown);
      if (!text || !room) return;
      this.input.value = "";
      room.msgs.push({ id: "me" + this.n++, text, actions: [], mine: true, used: false });
      this.draw();
      this.onPress?.({ roomId: this.shown, payload: { tag: "MessagePosted", value: { tag: "Text", value: { text } } } });
    });
    this.el = h("div.room", { role: "region", "aria-label": `${who}'s room for the job` },
      h("div.room-head", h("span.room-icon", { "aria-hidden": "true" }), h("div", this.title, h("p.room-sub", `Sign Off · ${who}'s room, replayed`))),
      this.list, form);
  }

  /** Shows the room for one job. */
  show(jobId: number) {
    this.shown = "room:" + roomSource(jobId);
    this.draw();
  }

  async registerRoom(req: { roomIdSource: string; name: string }) {
    const roomId = "room:" + req.roomIdSource;
    if (!this.rooms.has(roomId)) this.rooms.set(roomId, { name: req.name, msgs: [] });
    this.draw();
    return { roomId };
  }

  async sendMessage(roomId: string, p: Payload) {
    const id = "m" + this.n++;
    const room = this.rooms.get(roomId);
    if (!room) return { messageId: id };
    if (p.tag === "Text") room.msgs.push({ id, text: p.value.text, actions: [], mine: false, used: false });
    else {
      // Only the newest card is live, as in Chats: a step done anywhere spends the cards before it.
      if (p.value.actions.length) for (const m of room.msgs) m.used = true;
      room.msgs.push({ id, text: p.value.text ?? "", actions: p.value.actions, mine: false, used: false });
    }
    if (roomId === this.shown) this.draw();
    return { messageId: id };
  }

  private draw() {
    const room = this.rooms.get(this.shown);
    this.title.textContent = room?.name ?? "Sign Off";
    if (!room) { replace(this.list, h("li.msg.empty", "Nothing in this room yet.")); return; }
    replace(this.list, room.msgs.slice(-16).map((m) => h("li.msg", { class: m.mine ? "mine" : "bot" },
      h("p.msg-text", m.text.split("\n").map((line, i) => [i ? h("br") : null, line])),
      m.actions.length && !m.used ? h("div.msg-actions", m.actions.map((a) => h("button.msg-btn", {
        type: "button", disabled: m.used,
        onclick: () => {
          if (a.actionId === "no") { m.used = true; this.draw(); return; }
          // A pressed card is spent (the room answers with a new one); opening the page is not.
          if (!a.actionId.startsWith("page:")) m.used = true;
          room.msgs.push({ id: "me" + this.n++, text: a.title, actions: [], mine: true, used: false });
          this.draw();
          this.onPress?.({ roomId: this.shown, payload: { tag: "ActionTriggered", value: { messageId: m.id, actionId: a.actionId } } });
        },
      }, a.title))) : null,
    )));
    requestAnimationFrame(() => { this.list.scrollTop = this.list.scrollHeight; });
  }
}
