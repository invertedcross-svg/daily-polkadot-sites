// The chat's sample: the week in PRODUCT.md through the real bot on the fake chain, on several phones,
// so the fresh reader and the reviewers can read the chat before anyone holds a phone. Every line the
// product says comes out of the bot, and every button is pressed by its own words.
// Run: npm run chat-sample -- <file>     (the checks write .quality/chat-transcript.md)
import { GUITAR_OFFERS, PEOPLE, type Name } from "../demo/sample.ts";
import { at } from "../domain/when.ts";
import { itemLink } from "../site.ts";
import { HOME } from "./script.ts";
import { emptyTown, offers, phone as ring, putUp, type Town } from "./test/town.ts";

const lines: string[] = [];
let c: Town;
const capital = (who: string) => who[0]!.toUpperCase() + who.slice(1);

async function phone(who: Name, name = capital(who)) {
  const p = await ring(c, who, { hear: ({ text, options }) => {
    lines.push(`${HOME.name}, to ${name}: ${text.replace(/\n/g, "\n    ")}`);
    if (options.length) lines.push(`  buttons: ${options.map((o) => o.title).join(" | ")}`);
  } });
  return {
    look: p.look,
    say: async (text: string) => { lines.push(`${name}: ${text}`); await p.say(text); },
    press: async (title: string) => { lines.push(`${name} presses: ${title}`); const n = p.pages.length; await p.press(title); if (p.pages.length > n) lines.push("  (the page opens)"); },
  };
}
type P = Awaited<ReturnType<typeof phone>>;
const head = (text: string) => { lines.push(`\n## ${text}\n`); };
const day = (text: string, t: number) => { head(text); c.advance(t - c.now()); };
const all = async (...ps: P[]) => { for (const p of ps) await p.look(); };

async function guitar(): Promise<void> {
  c = emptyTown(at(2026, 12, 28, 9));
  putUp(c, "noor", { name: "Red guitar", floor: 150, hold: 400, opensAt: at(2027, 1, 3, 18), collectBy: at(2027, 1, 7, 18) });
  putUp(c, "noor", { name: "Round trumpet", floor: 40, hold: 120, opensAt: at(2027, 1, 4, 9), collectBy: at(2027, 1, 7, 18) });
  for (const o of GUITAR_OFFERS) { c.advance(o.at - c.now()); offers(c, PEOPLE[o.who], 1, 400, o.dollars, o.name); }
  offers(c, PEOPLE.leo, 2, 120, 60, "Leo");
  c.advance(at(2027, 1, 2, 17) - c.now());
  head("Saturday, 5 pm: Noor’s shop, and Kim, who is new and was sent a link");
  const noor = await phone("noor");
  const kim = await phone("nobody", "Kim");
  await kim.say(itemLink("lot", 1));
  await kim.press("Make an offer");
  await kim.say("100");
  await kim.say("$500");
  await kim.say("call me Kim");
  await kim.say("240");
  await kim.press("Yes");
  await all(noor, kim);
  await kim.say("when does it open?");
  await kim.press("Change it");
  await kim.say("290");
  await kim.say("yes");
  await all(noor, kim);
  await noor.say("red guitar");
  await noor.say("what’s the best one so far?");
  await noor.say("trumpet");
  await noor.press("Call it off");
  await noor.press("No");
  await noor.say("call it off");
  await noor.press("Yes");
  await noor.say("hello");
  await noor.press("Sell something");
  const ana = await phone("ana");
  await ana.press("Take it back");
  await ana.press("Yes");
  await ana.say("thanks");
  const tomas = await phone("tomas");
  const ines = await phone("ines");
  day("Sunday, 6 pm", at(2027, 1, 3, 18, 1));
  await all(noor, tomas, kim, ines);
  await noor.press("Finish the sale");
  await noor.press("Yes");
  await all(noor, tomas, kim, ines);
  await kim.say("hi");
  day("Tuesday, 11 am: Tomas is at the counter", at(2027, 1, 5, 11));
  await all(noor, tomas);
  await tomas.say("where do I collect it?");
  await tomas.press("I have it");
  await tomas.press("Yes");
  await all(noor, tomas);
}

async function armchair(): Promise<void> {
  c = emptyTown(at(2026, 12, 29, 7));
  putUp(c, "jun", { name: "Violet armchair", floor: 60, hold: 200, opensAt: at(2027, 1, 2, 21), collectBy: at(2027, 1, 4, 12) });
  putUp(c, "jun", { name: "Tall lamp", floor: 20, hold: 60, opensAt: at(2027, 1, 2, 21), collectBy: at(2027, 1, 4, 12) });
  head("The same week, Jun is moving. Saturday, 9 pm: an armchair and a lamp have opened");
  for (const [who, n] of [["ana", 130], ["ines", 95], ["tomas", 140]] as const) offers(c, PEOPLE[who], 1, 200, n, capital(who));
  offers(c, PEOPLE.ana, 2, 60, 35, "Ana");
  c.advance(at(2027, 1, 2, 21, 1) - c.now());
  const jun = await phone("jun"), tomas = await phone("tomas"), ana = await phone("ana");
  await jun.press("Violet armchair");
  await jun.press("Finish the sale");
  await jun.press("Yes");
  await all(jun, tomas, ana);
  await ana.say("lamp");
  await ana.press("My things");
  await ana.press("Get my $25 back");
  await ana.press("Yes");
  await all(jun);
  day("Sunday, 9:30 pm", at(2027, 1, 3, 21, 30));
  await all(jun, tomas, ana);
  await ana.say("lamp");
  await ana.press("Say when I’m coming");
  await ana.say("tomorrow 11 am");
  await ana.press("Yes");
  await all(jun);
  day("Monday, 11 am: Ana is at the door", at(2027, 1, 4, 11));
  await ana.say("lamp");
  await ana.press("I have it");
  await ana.press("Yes");
  await all(jun);
  day("Monday, 1 pm: nobody came for the armchair", at(2027, 1, 4, 13));
  await all(jun, tomas, ana);
  await jun.say("armchair");
  await jun.press("They never came");
  await jun.press("Yes");
  await all(jun, tomas, ana);
  day("Wednesday, 2 pm: no answer from Tomas", at(2027, 1, 6, 14));
  await all(jun, tomas);
  await jun.press("Finish it");
  await jun.press("Yes");
  await all(tomas);
  await jun.press("Ask Ana");
  await jun.press("Yes");
  await all(tomas, ana);
  await ana.press("I’ll take it");
  await ana.press("Yes");
  await ana.say("tomorrow 5 pm");
  await ana.press("Yes");
  await all(jun);
}

async function auction(): Promise<void> {
  c = emptyTown(at(2026, 12, 29, 7));
  putUp(c, "school", { name: "Paris chair", floor: 50, hold: 150, opensAt: at(2027, 1, 1, 18), collectBy: at(2027, 1, 4, 18) });
  const crowd = Object.values(PEOPLE).filter((p) => p !== PEOPLE.school);
  crowd.forEach((p, i) => offers(c, p, 1, 150, 60 + i * 5, `Guest ${i + 1}`, i === 2));
  c.advance(at(2027, 1, 1, 18, 1) - c.now());
  head(`A school’s auction: ${crowd.length} offers, and one that was spoiled by its maker, Tomas`);
  const school = await phone("school"), tomas = await phone("tomas");
  await school.press("Confirm the amounts");
  await school.press("Yes");
  day("Saturday, 7 am", at(2027, 1, 2, 7));
  await all(school, tomas);
  await school.press("Finish the sale");
  await school.press("Yes");
  await school.press("Pay the rest");
  await school.press("Yes");
  await all(school, tomas);
}

await guitar();
await armchair();
await auction();
const text = `# The chat, played on the sample\n\nNot a capture from the Polkadot app: this is the product's own worker code on the fake chain.\n\n${lines.join("\n")}\n`;
// Node only, and the page's tsconfig has no Node types: hence the two small declarations.
declare const process: { argv: string[]; stdout: { write(s: string): void } };
const file = process.argv[2];
if (file) ((await import("node:" + "fs")) as { writeFileSync(p: string, s: string): void }).writeFileSync(file, text);
else process.stdout.write(text);
