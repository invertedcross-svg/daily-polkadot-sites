# Pens Down

**A weekly pub quiz run from one phone per team.** Teams write their answers on their phone or in the quiz's room in the Polkadot app's Chats. When the host calls pens down, every sheet locks at the same moment. Every spelling of an answer falls into one pile, the host marks a question by tapping the right piles, and the scores reach every table before the next round starts. The entry pot goes to the winners by a split fixed before the first question.

Live on Paseo: [pens-down-dec19.paseo.li](https://pens-down-dec19.paseo.li) · in the Polkadot app: `pens-down-dec19.paseo` · try the [sample night](https://pens-down-dec19.paseo.li/#demo)

| A team writing round 3 | The host marking question 1 by piles | The marks land on the team's phone |
|---|---|---|
| ![Quiz Team Aguilera's round 3 sheet on a phone: a paper sheet over the dark pub table with eight numbered lines written in biro blue, Ulaanbaatar on line 1, and a Hand in button](public/hero/sheet-phone-dark.webp) | ![Dev marking round 3 on a phone: question 1, the capital of Mongolia, with the question set large, a pile of four paper slips reading Ulaanbaatar, also written Ulan Bator and ulaanbaatar, and a single slip reading Beijing from Sofa So Good](public/hero/marking-phone-dark.webp) | ![Quiz Team Aguilera's phone after round 3 is marked: plus 8 set large, second with 20 points, and their round 3 sheet back from the host with a blue tick on every line](public/hero/marked-phone-dark.webp) |

| Waiting for the last sheet |
|---|
| ![The host's view while a round is out: a large 4 of 5 handed in, The Mitochondria still writing 7 of 8 lines, and a note that their phone left the sheet for 40 seconds](public/hero/live-phone-dark.webp) |

All four are the [sample night](https://pens-down-dec19.paseo.li/#demo) at The Wheatsheaf on the live site. Inside the Polkadot app, each team also has a private room in Chats where it can write `4 Ulaanbaatar` and `hand in` instead of opening the page.

## Why it's useful

Most pub quizzes still run on paper and pens. Teams swap sheets with the next table to mark, half the night goes on reading bad handwriting and adding up, arguments start over whether "Ulan Bator" counts, and the entry money sits in a pint glass until someone works out the split. Quiz apps that do this charge the pub by the month, need a big screen, or ask every player to install something (sources in [PRODUCT.md](PRODUCT.md#complaint-mining)).

Dev runs the Tuesday quiz at The Wheatsheaf: six teams, six rounds of eight questions, $2 a head. With Pens Down:

- **Marking a round takes a minute, not ten.** Six teams' answers to one question become a few piles. Dev taps "Ulaanbaatar" once and all four teams in that pile get the point, spelled however they spelled it.
- **Nobody copies the next table.** A sheet is sealed on the team's phone before it leaves, so only that team and the host can read it, and pens down stops every sheet at the same moment.
- **Scores land on every phone between rounds.** No whiteboard, no totals read out wrong, no shouting over the music.
- **The pot pays itself out.** Captains pay the entry from the Polkadot app at the door, and at the end the winners collect from their own phones by the split Dev picked before question one, ties shared to the cent.
- **Teams without the app still play.** Dev adds them as paper teams, ticks their sheet by hand on the same marking screen, and their share of the pot is paid to Dev to hand over.

## How it works

1. **The host sets up the night:** a name, how many rounds and questions, the entry per head (or free) and the prize split. They get one link and a quiz number.
2. **Teams join** from the link or the number. One phone per table pays the entry for its players into the pot. Paper teams are added by the host.
3. **Each round,** the host opens the sheets and reads the questions out loud. Teams write on the page or in their room in Chats, and hand in when they're happy, or the host calls pens down and every sheet still out is sealed as it stands.
4. **The host marks by piles.** For each question, matching answers are grouped (case, accents, spaces and small spelling slips ignored), and one tap marks a whole pile right. Paper teams are ticked by hand on the same screen. Every team's phone then shows its ticks, its round score and its place.
5. **At the end,** the host finishes the night and the winners collect their share. If the host never finishes, everyone can take their entry back after the night's finish-by time.

## Why Polkadot

- **The night is a contract on Paseo Asset Hub** (`contracts/PensDown.sol`, at `0xfd50cda57d71e807888e7314d544b640a601571e`). It holds the pot in CASH, refuses a sheet after pens down, and pays out by the split fixed when the night was made, so the host can't change the rules after seeing the scores. It's free to use and belongs to no company.
- **Sheets are sealed, not just hidden.** Each team's answers are encrypted on its phone to the host's key and its own (X25519 and XChaCha20-Poly1305) before they're sent, so the next table, the pub and anyone reading the chain see nothing until the host opens them.
- **The Polkadot app is the whole table's kit.** Paying the entry, the team's room in Chats, a notification when a round opens, sign-in by the app's account and the app's name for the captain all come from the app, so nobody installs anything else.
- **Live signals without a server.** Who has handed in, how many lines a team has written and whether a phone left the sheet travel on Polkadot's statement store, so the host sees the room fill in as it happens.

## For developers

- `src/domain`: the night's rules mirrored from the contract (`quiz.ts`), grouping answers into piles (`answers.ts`, property-tested), scores and the split to the cent (`score.ts`, `money.ts`), reading `4 Ulaanbaatar` and other chat commands (`chat.ts`) and sealed sheets (`seal.ts`).
- `src/chain`: Paseo (`paseo.ts`), the Polkadot app (`host.ts`), the statement store (`statements.ts`) and an in-memory chain for the sample night and tests (`fake.ts`).
- `src/worker`: the chat. `bot.ts` runs each team's room and the host's room; `logic.ts` decides what each room says, with numbered text options for app builds that show only text.
- `src/screens` and `src/ui`: the home page, a night for the host, a team and a visitor, hosting a night, and joining by number; the pile board, the answer sheet and the standings table.
- `contracts`: `PensDown.sol` with Foundry tests and a smoke test that runs after deploy.
- Tests run in CI (`.github/workflows/quality.yml`): `npm test`, `tsc`, the build, the chat bot's bundle, Foundry, Playwright screenshots on phone and desktop in light and dark, and axe.

Design notes are in [DESIGN.md](DESIGN.md), the product pitch in [PRODUCT.md](PRODUCT.md) and the reviews in [REVIEW.md](REVIEW.md).
