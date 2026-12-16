// Reads one job and everything its view needs: the job, its history, its sealed words opened
// with this device's link key, and the client's sealed name.

import type { Backend } from "../chain/types.ts";
import { openClient, openWords } from "../domain/words.ts";
import type { KeyRing } from "./keys.ts";
import { view, type JobView } from "./view.ts";

export async function loadView(b: Backend, id: number, keys: KeyRing, tz?: string, linkOverride?: Uint8Array | null): Promise<JobView | null> {
  const job = await b.getJob(id);
  if (!job) return null;
  const [trail, stored, secret] = await Promise.all([b.trail(id), keys.link(id), keys.secret(id)]);
  const link = linkOverride ?? stored;
  const words = link ? await openWords(link, job.sealedTerms) : null;
  const clientWords = link ? await openClient(link, job.clientNote) : null;
  return view({ job, trail, me: b.me(), now: b.now(), words, clientWords, hasLink: !!words, hasSecret: !!secret, tz });
}
