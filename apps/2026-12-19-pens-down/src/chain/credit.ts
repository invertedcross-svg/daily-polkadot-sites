// The free credit (PGAS) that pays an account's network fee and its storage deposit. The app hands it
// out on request and it lands on chain some seconds later. A new account has none, and a call that is
// checked before it lands fails for want of money, though nobody has to pay.

/** Several times what one call takes: putting a thing up holds 1,651,200,000 as its deposit (probe of 2 Jan 2027). */
export const ENOUGH = 20_000_000_000n;

export interface Credit {
  /** What the account has now, or null when that can't be read. */
  balance(): Promise<bigint | null>;
  /** Asks the app for more. False when it gave none. */
  ask(): Promise<boolean>;
  pause(ms: number): Promise<void>;
}

/** Waits until the account has credit, asking the app for it when it is short. False when none came. */
export async function haveCredit(c: Credit, looks = 20): Promise<boolean> {
  const fine = async () => { const b = await c.balance(); return b === null || b >= ENOUGH; };
  if (await fine()) return true;
  // A no can be the answer to an earlier request that is still on its way, so look a few times anyway.
  const gave = await c.ask();
  for (let i = 0; i < (gave ? looks : 3); i++) {
    if (await fine()) return true;
    await c.pause(3000);
  }
  return fine();
}
