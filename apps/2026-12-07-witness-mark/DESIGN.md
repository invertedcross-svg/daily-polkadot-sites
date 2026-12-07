# Witness Mark: design brief

## Who and what
For anyone who makes things and may one day need to show they had them first: a writer with a draft chapter, a designer sending a pitch, a researcher with a dataset, a founder before an NDA meeting. The moment: right before the work leaves their hands. One job: prove a file existed today, without showing the file to anyone. Witness Mark fingerprints the file on the device, writes only that fingerprint to Paseo from the Polkadot app, and hands back a certificate anyone can check against the original later.

Tone: exact, calm, quietly ceremonial. It should feel like having a document stamped and embossed at a notary's desk.

## Screens and their one job
1. **Seal (default):** take a file (or typed text), fingerprint it locally and show the draft certificate.
2. **Certificate:** the record itself. Title, file name and size, the fingerprint in groups of eight, the rosette drawn from it, and once sealed: block, time, account, block hash. Draft state carries a "Not yet sealed" band.
3. **Review sheet:** before the Polkadot app asks for approval, show exactly what gets written: network, from, the one line of text going on chain, that the file never leaves the device, that the note is public and permanent, and the network fee.
4. **Check:** open a certificate (link or saved file) and drop the original to see "Matches" or "Doesn't match". Inside the Polkadot app, also confirm the note in its block on Paseo.
5. **Your seals:** the certificates made on this device, newest first, to reopen or share.

## Key flows
- **First run:** a large drop area with three short steps (Choose a file, Seal it from the Polkadot app, Keep the certificate) and "Try with a sample text" that fills the text box.
- **Seal:** choose or drop a file → reading and fingerprinting with a progress bar → draft certificate with a title field → Seal on Paseo → review sheet → permission (first time only) → Approve in the Polkadot app → Sending to Paseo → In a block → Finalised → sealed certificate with stamp, Copy link, Save certificate, Print.
- **Check:** open a certificate link or load a saved certificate → drop the original → Matches / Doesn't match, with both fingerprints compared → (in the Polkadot app) Confirm on Paseo → found in block #N, or why it can't be read from here.
- **Recovery:** file too large (over 1 GB) → say so and suggest a smaller export; read error → say the file couldn't be read and to try again; signing rejected → nothing was written, try again; network error → nothing written unless the block says so; browser-only → everything but sealing and the chain check works, and the chip says to open it in the Polkadot app.

## Research findings used
| Finding | Source | Decision |
|---|---|---|
| OpenTimestamps keeps one drop zone for stamping and checking, hashes in the browser "preserving your privacy", and shows progress while hashing; it barely explains verification or pending states. | https://opentimestamps.org/ | Fingerprint in the browser and say so in plain words next to the drop area. Show a determinate progress bar. Make Check a first-class tab with explicit Matches / Doesn't match results and named pending states. |
| WIPO: a fingerprint plus a permanent timestamp proves existence and integrity, but the smallest change to the file voids the proof, so the exact original must be kept; each version needs its own certificate. | https://www.wipo.int/web/wipo-magazine/articles/ip-is-a-journey-blockchain-and-encrypted-storage-are-your-best-friends-55851 | After sealing, tell people to keep the exact original next to the certificate, and offer Save certificate as a file. "Your seals" lists versions separately. |
| Drag and drop is mouse-dependent; always pair it with a keyboard-reachable "Select file" button, and announce async results through `role="status"`; progress gets `role="progressbar"`. | https://design.visa.com/patterns/file-upload/accessibility/ | The drop area contains a real Choose a file button; status lines are live regions; the progress bar has role and values. |
| Apple HIG: highlight a destination only while something is over it, give visual feedback when a drop fails, and show progress when a dropped item needs time. | https://developer.apple.com/design/human-interface-guidelines/drag-and-drop.md | Drop area lights up with an inked border only during dragover, shakes gently on a rejected drop, and shows progress during reading. |
| Ledger: review starts with an intent line naming the action and network, explicit labels, reject always visible, never claim success before it is on chain. | https://developers.ledger.com/docs/device-app/integration/design-guidelines/transactions | Review sheet opens with "Record a fingerprint · Paseo Asset Hub", shows the exact on-chain text, Cancel always visible, and the certificate only says Sealed after finality. |
| EUIPO: guilloché is fine engraved wavy linework with gradual colour shifts, used on banknotes and certificates because it signals authenticity at a glance. | https://euipo.europa.eu/anti-counterfeiting-and-anti-piracy-technology-guide/marking-technologies/guillocherainbow-printing | The certificate's emblem is a guilloché rosette drawn from the fingerprint with a blue-to-teal-to-violet "rainbow print" gradient, so two different files visibly get two different rosettes. |
| MathWorld: guilloché figures come from nested sums of sinusoids inside inner and outer envelopes. | https://mathworld.wolfram.com/GuillochePattern.html | The rosette is a family of polar curves, r(t) = base + a·sin(lobes·t) + b·sin(ripple·t), with lobes, ripple, depth and twist taken from fingerprint bytes. |
| Unbounded is an open-source wide display face funded by the Polkadot treasury. | https://fonts.google.com/specimen/Unbounded/about | Unbounded for display: its wide, engraved-looking capitals suit certificate headings and fit a Polkadot-native app. |

## Visual identity: "Intaglio"
- **Type:** Unbounded (500, 700) for display and the certificate headings; JetBrains Mono (400, 500) for fingerprints, block hashes and numbers (tabular, distinct 0/O and 1/l); system sans for body. All self-hosted, Latin subset only.
- **Palette (light):** paper `#eceee7`, sheet `#fbfbf7`, ink `#121a2e`, muted `#4f5667`, rule `#d3d6dd`, field border `#7b8291`, intaglio blue `#2a35c9`, on-blue `#ffffff`, teal `#0f7c78`, violet `#7a3fb8`, success `#17733f`, danger `#b42318`.
- **Palette (dark):** paper `#0b0e18`, sheet `#141a2a`, ink `#e9ecf6`, muted `#a3abbd`, rule `#2b3348`, field border `#6f7891`, intaglio blue `#9aa6ff`, on-blue `#0b0e18`, teal `#5cc8c2`, violet `#c3a0f2`, success `#5bd690`, danger `#ff8f80`.
- **Layout idea:** a notary's desk. The certificate is an object with a fine double-rule border, corner rosettes and microprint along the frame; the controls sit beside it like the desk's tools.
- **Iconography:** a small set of 1.5px-stroke inline SVG icons drawn for this app (file, seal, check, link, download, print). The rosette is the only illustration.
- **Motion:** the rosette draws itself in on a new fingerprint (stroke dash, 400ms); the SEALED stamp presses in (scale 1.15 → 1, 250ms); a failed drop shakes 3px. All off under `prefers-reduced-motion`.

## Layouts
- **Phone (up to 719px):** one column. Header with the status chip, then the Seal / Check segmented control, then the working card (drop area or text box, title field, progress, the Seal button) in the first screen. The certificate follows, then Your seals. The main action sits at the bottom of the working card, within thumb reach, with room left for the host's bottom bar.
- **720 to 959px:** the same order in one wider column (max 680px), certificate at full column width.
- **Desktop (960px and up):** a two-column desk capped at 1200px: the certificate on the left (about 7 parts) as the large object, a rail on the right (5 parts) with the Seal / Check control, the working card and Your seals. The rail is sticky only on screens at least 820px tall. 88px top padding clears the host's floating bar.

## Critique log
(filled in after the live review)
