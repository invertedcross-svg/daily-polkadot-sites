// A message with real buttons: a Custom message whose native tree the worker draws.
// Behind SWITCHES.cardButtons. The numbered text in text.ts is the proven way.
//
// Colors and text styles are the app's own tokens: a card cannot carry the product's. Sizes are whole
// numbers, and a Column has no gap, so space comes from margins that name all four edges.

import type { getChatManager } from "@parity/product-sdk-host";
import type { Hex } from "../chain/ports.ts";
import type { Option } from "./text.ts";

export type ChatManager = NonNullable<Awaited<ReturnType<typeof getChatManager>>>;
type DrawRequests = Parameters<ChatManager["onCustomMessageRenderingRequest"]>[0];
export type DrawRequest = Parameters<DrawRequests>[0];
type Source = ReturnType<DrawRequests>;
/** The native tree. */
export type Node = Parameters<NonNullable<Parameters<Source["subscribe"]>[0]["next"]>>[0];

export const CARD_TYPE = "options";
/** The room travels in the payload, because a drawing request does not name it. */
export interface Card { room: string; text: string; options: Option[] }

export const encodeCard = (card: Card): Hex =>
  `0x${Array.from(new TextEncoder().encode(JSON.stringify(card)), (b) => b.toString(16).padStart(2, "0")).join("")}`;

export function decodeCard(payload: Uint8Array): Card | null {
  try {
    const c = JSON.parse(new TextDecoder().decode(payload)) as Card;
    const ok = typeof c.room === "string" && typeof c.text === "string" && Array.isArray(c.options) && c.options.every((o) => typeof o?.id === "string" && typeof o.title === "string");
    return ok ? c : null;
  } catch { return null; }
}

/** `pressed` is the option on its way: it shows as loading and the others switch off. "done" switches all off. */
export type Pressed = { id: string; done: boolean } | null;

export function cardTree(card: Card, pressed: Pressed): Node {
  const top = (n: number) => ({ tag: "Margin" as const, value: { top: n, end: 0, bottom: 0, start: 0 } });
  return {
    tag: "Column",
    value: {
      modifiers: [{ tag: "Padding", value: { top: 12, end: 12, bottom: 12, start: 12 } }, { tag: "FillWidth", value: true }],
      props: {},
      children: [
        { tag: "Text", value: { modifiers: [], props: { style: "BodyLargeRegular", color: "FgPrimary" }, children: [{ tag: "String", value: { text: card.text } }] } },
        ...card.options.map((o, i): Node => ({
          tag: "Button",
          value: {
            modifiers: [top(i === 0 ? 12 : 8), { tag: "FillWidth", value: true }],
            props: { text: o.title, variant: i === 0 ? "Primary" : "Secondary", enabled: pressed === null, loading: pressed?.id === o.id && !pressed.done, clickAction: o.id },
            children: [],
          },
        })),
      ],
    },
  };
}

/** Draws every card and passes each press on once. `press` resolves when the bot has answered it. */
export function drawCards(press: (room: string, optionId: string) => Promise<void>): DrawRequests {
  const pressed = new Map<string, Pressed>();
  return (request) => ({
    subscribe(observer) {
      const card = decodeCard(request.payload);
      if (!card) { observer.error?.(new Error("unreadable card")); return { unsubscribe: () => undefined }; }
      const draw = () => observer.next?.(cardTree(card, pressed.get(request.messageId) ?? null));
      const stop = request.subscribeActions((id) => {
        if (pressed.get(request.messageId) || !card.options.some((o) => o.id === id)) return;
        pressed.set(request.messageId, { id, done: false });
        draw();
        const done = () => { pressed.set(request.messageId, { id, done: true }); draw(); };
        press(card.room, id).then(done, done);
      });
      draw();
      return { unsubscribe: stop };
    },
  });
}
