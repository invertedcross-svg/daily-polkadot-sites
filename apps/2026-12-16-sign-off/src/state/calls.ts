// From "the button someone pressed" to the contract call, shared by the page and the chat, so
// both send exactly the same thing.

import type { Call } from "../chain/types.ts";
import { ChainError } from "../chain/types.ts";
import { invite, toHex } from "../domain/crypto.ts";
import { sealClient } from "../domain/words.ts";
import type { KeyRing } from "./keys.ts";
import type { ActId, JobView } from "./view.ts";

export interface CallExtras { item?: number; clientName?: string; tz?: string; link?: Uint8Array | null }

export async function callFor(act: ActId, v: JobView, keys: KeyRing, x: CallExtras = {}): Promise<Call> {
  const id = v.job.id;
  switch (act) {
    case "lock": {
      const link = x.link ?? (await keys.link(id));
      if (!link) throw new ChainError("Open the job from the link you were sent to lock it.", "NoLink");
      const note = x.clientName?.trim() ? await sealClient(link, { name: x.clientName, tz: x.tz }) : "0x";
      return { fn: "lock", id, invite: invite(link), note, value: v.job.amount };
    }
    case "collect": {
      const secret = await keys.secret(id);
      if (!secret) throw new ChainError("This device doesn't hold the key you delivered with. Open Sign Off on the device you delivered from, or open your saved key link here first.", "NoSecret");
      return { fn: "collect", id, secret: toHex(secret) };
    }
    case "flag":
      if (!x.item) throw new ChainError("Pick the checklist line that's missing.", "NoItem");
      return { fn: "flag", id, item: x.item };
    case "signOff": case "askChanges": case "reclaim": case "giveBack": case "cancel":
      return { fn: act, id };
    default:
      throw new ChainError("That can't be done from here.", "NotHere");
  }
}
