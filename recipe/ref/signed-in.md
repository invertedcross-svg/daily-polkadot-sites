# The first write by a real, signed-in person

Read this before you write anything in `src/chain/` or `src/state/` that signs, pays or stores a file.

Best Offer passed its tests, its CI and its reviews, was merged, and then failed three times in a row for the first person who used it in the Polkadot app (2 Jan 2027). Nothing had caught it, because the sample and the fake chain are always signed in, always funded and always allowed. A new person is none of these.

`starter/` has all three fixes since 2 Jan 2027. What is left for you is the order of calls in your own `src/state/`, and the tests below.

## What went wrong

| The person saw | Cause | Do this | Where |
|---|---|---|---|
| "Sign in to the Polkadot app first", while signed in | The page stored the photo before it had asked the app for the account. And it gave up after 8 seconds, while the app was still asking the person | Every write waits for the account first, before it stores or checks anything. Wait up to two minutes. Say "sign in" only when that wait ends with no account | `account()` in `src/chain/host.ts`, `signer()` in `src/state/app.ts`. Used right: `signedIn()` in Best Offer's `src/state/world.ts` |
| "There isn't enough for the network's fee", though the app pays it | The app's free credit lands some seconds after the account does, and a new account has nothing before that. The dry run then fails | When credit is low, ask for it once and wait for it. If none shows, still let the app try the write: it may hand credit out with it | `src/chain/credit.ts`, `paid()` and `dryRun()` in `src/chain/paseo.ts` |
| "Your free credit hasn't arrived", again and again | It was most likely never the credit. The photo was signed with the person's account, but the app gives the file allowance to an account of its own for the site. Bulletin answered `Invalid: Payment`, and our code read every "payment" as the network's fee | Store files with `getPreimageManager()` and `submit(bytes)` from `product-sdk-host`, never with `CloudStorageClient.store().send()` and the person's signer | `src/chain/files.ts` |

## In the starter

- `app.signer()` waits for the account and fails with `no-account` when none comes. Call it first in every write.
- `src/chain/files.ts` stores and reads files. Delete it, its test and the `photo` failure when the product keeps none.
- One file holds 2 MiB at most. `apps/2026-12-16-sign-off/src/chain/upload.ts` sends a bigger one in pieces.

## Rules

1. **Order:** the account, then files, then credit, then the dry run, then the signature.
2. **One request to the app at a time.** Some Android builds answer two at once with silence (`allow()` in `src/chain/host.ts` queues them).
3. **Each step has its own failure.** A photo that did not save never uses the words for a fee. Map an error where it happens, not by a word found in its text.
4. **Keep the reason.** When a failure comes from the app, put what the app answered in the message. The builder cannot sign in, so the person's screen is the only log there is. This is what ended the guessing.
5. **Nobody is told to buy anything.** Fees and deposits are free in the app, so a message about a missing fee is a fault in the site until proven otherwise.

## Tests that catch it

Write these for every call that signs, pays or stores. Examples are in `apps/2027-01-01-best-offer/src/`.

- The account arrives late: files and contract refuse until it was asked for (`state/world.test.ts`, `chain/slow.test.ts`).
- The credit is zero, then lands; and is zero and never comes (`chain/credit.test.ts`).
- The file store refuses once, refuses always, and never answers (`chain/files.test.ts`).

The build check fails an app that stores files with `.store(…).send()`. Until 2 Jan 2027 it asked for exactly that, which is how five sites came to have the same fault.

`node tools/probe/fees.mjs` runs in "Probe Paseo" and shows, for an empty account, one with only free credit and one with PAS, whether a write passes.

## Before it is called done

No test here signs in to the real app. So the report asks the owner to do the product's main action once in the Polkadot app, from the preview, **before** it asks for the merge. It says which action, and to press Reload first if the app offers a new version.
