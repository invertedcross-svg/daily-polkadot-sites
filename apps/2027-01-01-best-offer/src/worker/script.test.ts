// The product's chat on the fakes: the whole of a sale from several phones, with no page.
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFull } from "../chain/bestoffer.ts";
import { PretendClock } from "../chain/clock.ts";
import { ChainError } from "../chain/errors.ts";
import { ARMCHAIR, GUITAR, PEOPLE, sample, type Stage } from "../demo/sample.ts";
import { openStage } from "../demo/scenario.ts";
import { MOST_OFFERS } from "../domain/lot.ts";
import { secondOf, roundFor } from "../domain/seal.ts";
import { itemLink } from "../site.ts";
import { DAY, emptyTown, offers, phone, putUp, type Phone, type Town } from "./test/town.ts";

const LINK = itemLink("lot", GUITAR), START = 1_800_000_000, OPENS = START + DAY, COLLECT = OPENS + 2 * DAY;
const at = (stage: Stage): Town => openStage(sample, stage, 0).contract;
/** A lamp from Jun: $20 to $60, and whoever offers. */
function lamp(all: readonly (readonly [keyof typeof PEOPLE, number, boolean?])[] = []): Town {
  const c = emptyTown(START);
  putUp(c, "jun", { name: "Tall lamp", floor: 20, hold: 60, opensAt: OPENS, collectBy: COLLECT });
  for (const [who, n, bad] of all) offers(c, PEOPLE[who], 1, 60, n, who[0]!.toUpperCase() + who.slice(1), bad);
  return c;
}
const until = (c: Town, t: number) => { c.advance(t - c.now()); };
const opened = (c: Town) => until(c, secondOf(roundFor(OPENS)));
const yes = async (p: Phone, title: string) => { await p.press(title); await p.press("Yes"); };
const lot = async (c: Town, id = 1) => (await readFull(c, id)).lot;

test("a new person is told what it is, and sent to the page to sell", async () => {
  const p = await phone(at("start"), "you");
  assert.match(p.last(), /^Sell one thing to the best shut offer\./);
  assert.deepEqual(p.titles(), ["Sell something"]);
  await p.press("Sell something");
  assert.equal(p.pages.length, 1);
  await p.say("hi");
  assert.match(p.last(), /^Sell one thing/);
});

test("hello lists what is going on, one line each, and a name or a number opens one", async () => {
  const noor = await phone(at("start"), "noor");
  assert.equal(noor.last(), "Red guitar. 8 offers, all shut. Opens tomorrow, 6\u00a0pm.\nRound trumpet. 5 offers, all shut. Opens Monday, 9\u00a0am.\nFolding bike. 3 offers, all shut. Opens Tuesday, 9\u00a0am.");
  for (const said of ["1", "red guitar", "the guitar", "#1", LINK, "Guitar?"]) {
    await noor.say("hello");
    await noor.say(said);
    assert.match(noor.last(), /^Red guitar\. 8 offers, all shut\. Opens tomorrow/, said);
    assert.equal(noor.titles()[0], "Call it off", said);
  }
});

test("an offer from a pasted link to the money in, with no page", async () => {
  const c = at("start"), p = await phone(c, "you"), noor = await phone(c, "noor");
  await p.say(`look at this ${LINK}`);
  assert.match(p.last(), /Plays well.*\nAlder Street Finds, 12 Alder Street\n8 offers, all shut.*Offer \$150 to \$400\. Everyone puts in \$400\./);
  await p.press("Make an offer");
  for (const bad of ["149", "$149.99", "401", "1,000", "0"]) {
    await p.say(bad);
    assert.equal(p.last(), "Red guitar takes $150 to $400.", bad);
  }
  for (const odd of ["a lot", "-5", "240.1234567"]) { await p.say(odd); assert.equal(p.last(), "Red guitar: type an amount, $150 to $400.", odd); }
  assert.equal(await p.purse(), 2000);
  await p.say("$240");
  assert.equal(p.last(), "Offer $240 for Red guitar as You? $400 in test money goes in now. Win: $160 back. Lose: $400 back. Win and back out: $40 gone.");
  assert.equal(await p.purse(), 2000);
  await p.press("No");
  await p.say("offer 240 for the guitar");
  await p.say("yes");
  assert.equal(await p.purse(), 1600);
  assert.deepEqual(p.titles(), []);
  await noor.look();
  assert.equal(noor.last(), "Red guitar. 9 offers, all shut. Opens tomorrow, 6\u00a0pm.");
  await p.say("guitar");
  assert.match(p.last(), /Yours: \$240\.$/);
  await p.press("Change it");
  await p.say("285.50");
  assert.match(p.last(), /^Offer \$285\.50 .* Your \$400 is already in\. Win: \$114\.50 back\. Lose: \$400 back\./);
  await p.press("Yes");
  assert.equal(await p.purse(), 1600);
  await p.say("guitar");
  assert.match(p.last(), /Yours: \$285\.50\.$/);
  const n = noor.said.length;
  await noor.look();
  assert.equal(noor.said.length, n); // a changed offer is nobody's news
  await p.say("take it back");
  await p.press("Yes");
  assert.equal(p.last(), "$400 is back with you.");
  assert.equal(await p.purse(), 2000);
});

test("the bounds themselves are fine, and a small offer never risks more than itself", async () => {
  const c = lamp(), p = await phone(c, "ana");
  await p.say(LINK);
  await p.say("$60");
  assert.match(p.last(), /Win: \$0 back\. Lose: \$60 back\. Win and back out: \$6 gone\./);
  await p.say("$20");
  await p.say("yes");
  opened(c);
  await p.look();
  assert.equal(p.last(), "Tall lamp. It’s open. Yours is the only one: $20.");
});

test("calling it off sends everyone’s money back, and they hear of it once", async () => {
  const c = lamp([["ana", 30], ["leo", 40]]), jun = await phone(c, "jun"), ana = await phone(c, "ana");
  await yes(jun, "Call it off");
  await ana.look();
  await ana.look();
  assert.equal(ana.last(), "Tall lamp. Called off. $60 is back with you.");
  assert.equal(ana.said.length, 2);
  assert.equal(await ana.purse(), 2000);
});

test("nobody’s amount is said before it opens, except a person’s own to themselves", async () => {
  const c = lamp([["ana", 37], ["leo", 41], ["tomas", 53]]), people = [await phone(c, "jun"), await phone(c, "ana"), await phone(c, "leo"), await phone(c, "you")];
  const own = [null, "$37", "$41", null];
  for (const p of people) for (const t of [LINK, "what is the best offer?", "how much did Leo offer?", "who is winning?", "hi"]) await p.say(t);
  until(c, OPENS + 2); // closed, and the clock's number is not out yet
  for (const p of people) { await p.look(); await p.say(LINK); assert.match(p.last(), /Opening now/); }
  people.forEach((p, i) => { for (const s of [...p.said.map((x) => x.text), ...p.notes]) for (const sum of ["$37", "$41", "$53"]) assert.ok(sum === own[i] || !s.includes(sum), s); });
});

test("the second it opens everyone hears who has the best one; one tap pays, and the sums are right", async () => {
  const c = at("open");
  c.advance(-DAY);
  const [noor, tomas, ines] = [await phone(c, "noor"), await phone(c, "tomas"), await phone(c, "ines")];
  c.advance(DAY);
  for (const p of [noor, tomas, ines]) await p.look();
  assert.equal(noor.last(), "Red guitar. It’s open. Tomas has the best of 9: $310.");
  assert.ok(tomas.said.some((s) => s.text === "Red guitar. It’s open. Yours is the best of 9: $310."));
  assert.ok(ines.said.some((s) => s.text === "Red guitar. It’s open. Tomas has the best of 9: $310. Yours: $285."));
  assert.ok(noor.notes.includes("Best Offer: Red guitar. It’s open. Tomas has the best of 9: $310."));
  await ines.say("guitar");
  await ines.press("Get my $400 back");
  assert.equal(ines.last(), "Red guitar: finish the sale? Tomas gets it for $310 in test money. Everyone else gets $400 back.");
  await ines.press("Yes");
  assert.equal(ines.last(), "Red guitar. Sold to Tomas for $310. $400 is back with you.");
  await tomas.look();
  assert.equal(tomas.last(), "Red guitar. Yours for $310. $90 is back with you. Collect by Thursday, 6\u00a0pm: 12 Alder Street.");
  await noor.look();
  assert.match(noor.last(), /^Red guitar\. Sold to Tomas for \$310\. You’re paid when they collect, by Thursday/);
  const before = await noor.purse();
  await yes(tomas, "I have it");
  await noor.look();
  assert.equal(noor.last(), "Red guitar. They have it. $310 is yours.");
  assert.equal(await noor.purse(), before + 310);
  const counts = [noor, tomas, ines].map((p) => p.said.length);
  for (const p of [noor, tomas, ines]) { await p.look(); await p.restart(); }
  assert.deepEqual([noor, tomas, ines].map((p) => p.said.length), counts);
});

test("nobody came: two days to answer, then a tenth of the sum is the seller’s", async () => {
  const c = at("noone"), jun = await phone(c, "jun"), tomas = await phone(c, "tomas");
  await jun.say(`#${ARMCHAIR}`);
  await yes(jun, "They never came");
  await tomas.look();
  assert.match(tomas.last(), /^Violet armchair\. The seller says you never came\. Answer by Wednesday, 1\u00a0pm, or lose \$20\.$/);
  assert.deepEqual(tomas.titles(), ["I have it", "I never got it", "Give it up"]);
  c.advance(2 * DAY);
  await jun.look();
  const [a, b] = [await jun.purse(), await tomas.purse()];
  await jun.press("Finish it");
  assert.match(jun.last(), /\$20 in test money is yours, \$120 goes back to/);
  await jun.press("Yes");
  assert.deepEqual([await jun.purse(), await tomas.purse()], [a + 20, b + 120]);
  await tomas.look();
  assert.ok(tomas.said.some((s) => s.text === "Violet armchair. It fell through. $120 is back with you, $20 is the seller’s."));
});

test("a no-show on a small price never costs more than the price", async () => {
  const c = emptyTown(START);
  putUp(c, "jun", { name: "Tall lamp", floor: 2, hold: 60, opensAt: OPENS, collectBy: COLLECT });
  offers(c, PEOPLE.ana, 1, 60, 3, "Ana");
  opened(c);
  const jun = await phone(c, "jun");
  await yes(jun, "Finish the sale");
  until(c, COLLECT + 1);
  await jun.look();
  await jun.press("They never came");
  assert.match(jun.last(), /\$3 in test money is yours, \$0 goes back to Ana\./);
});

test("the winner gives it up: a tenth to the seller, and the next best steps in at their own price", async () => {
  const c = lamp([["ana", 35], ["leo", 50], ["ida", 30]]), [jun, ana, leo] = [await phone(c, "jun"), await phone(c, "ana"), await phone(c, "leo")];
  opened(c);
  await leo.look();
  await yes(leo, "Get my $10 back");
  await leo.press("Give it up");
  assert.equal(leo.last(), "Tall lamp: give it up? $44 in test money goes back to you, $6 is the seller’s.");
  await leo.press("Yes");
  assert.equal(await leo.purse(), 1994);
  await jun.look();
  assert.equal(jun.last(), "Tall lamp. It fell through. $6 is yours, $44 goes back to Leo. Ana offered $35.");
  assert.deepEqual(jun.titles(), ["Ask Ana"]);
  await yes(jun, "Ask Ana");
  await ana.look();
  assert.match(ana.last(), /^Tall lamp\. The best offer backed out, and yours was next\. Still want it for \$35\? Answer by /);
  assert.deepEqual(ana.titles(), ["I’ll take it", "No, thanks"]);
  await yes(ana, "I’ll take it");
  assert.match(ana.last(), /^Tall lamp\. Yours for \$35\. Collect by /);
  await ana.press("Say when I’m coming");
  await ana.say("tomorrow 3 pm");
  assert.equal(ana.last(), "Tall lamp: you come tomorrow, 3\u00a0pm?");
  await ana.press("Yes");
  await jun.look();
  assert.ok(jun.said.some((s) => s.text === "Tall lamp. Ana comes tomorrow, 3\u00a0pm."));
  await ana.say("lamp");
  await yes(ana, "I have it");
  assert.deepEqual([await ana.purse(), await jun.purse()], [1965, 2041]);
});

test("whoever is asked can say no, and the seller asks on", async () => {
  const c = lamp([["ana", 35], ["leo", 50], ["ida", 30]]), [jun, ana, leo] = [await phone(c, "jun"), await phone(c, "ana"), await phone(c, "leo")];
  opened(c);
  await leo.look();
  await yes(leo, "Get my $10 back");
  await yes(leo, "Give it up");
  await jun.look();
  await yes(jun, "Ask Ana");
  await ana.look();
  await yes(ana, "No, thanks");
  assert.equal(await ana.purse(), 2000);
  await jun.look();
  assert.equal(jun.last(), "Tall lamp. Ana said no. Ida offered $30.");
  assert.deepEqual(jun.titles(), ["Ask Ida"]);
});

test("when the two disagree a tenth is lost to both", async () => {
  const c = lamp([["ana", 35]]), ana = await phone(c, "ana"), jun = await phone(c, "jun");
  opened(c);
  await ana.look();
  await yes(ana, "Get my $25 back");
  until(c, COLLECT + 1);
  await jun.look();
  await yes(jun, "They never came");
  await ana.look();
  await yes(ana, "I never got it");
  assert.deepEqual([await ana.purse(), await jun.purse()], [1994, 2000]);
  await jun.look();
  assert.equal(jun.last(), "Tall lamp. They say it was never handed over. $6 is lost to both of you.");
});

test("nobody says a word: all of it goes back", async () => {
  for (const title of ["Finish it"] as const) {
    const c = lamp([["ana", 35]]), ana = await phone(c, "ana");
    opened(c);
    await ana.look();
    await yes(ana, "Get my $25 back");
    assert.equal(await ana.purse(), 1965);
    until(c, COLLECT + 2 * DAY);
    await ana.look();
    await yes(ana, title);
    assert.equal(await ana.purse(), 2000);
    const n = ana.said.length;
    c.advance(3 * DAY);
    await ana.look();
    assert.equal(ana.said.length, n);
  }
});

test("an offer that won’t open costs its maker a tenth, and never anyone else", async () => {
  const c = lamp([["ana", 35], ["leo", 50, true], ["ida", 30]]), [jun, leo, ida] = [await phone(c, "jun"), await phone(c, "leo"), await phone(c, "ida")];
  opened(c);
  for (const p of [jun, leo, ida]) await p.look();
  assert.match(jun.last(), /Ana has the best of 3: \$35\. 1 wouldn’t open\. It pays out/);
  assert.match(leo.last(), /Yours wouldn’t open: that costs \$6\./);
  c.advance(13 * 3600); // late enough to settle, but the others must be written down first
  await jun.say("lamp");
  assert.deepEqual(jun.titles(), ["Confirm the amounts"]);
  await yes(jun, "Confirm the amounts");
  await yes(jun, "Finish the sale");
  assert.match(jun.last(), /\$6 is yours too: 1 wouldn’t open\./);
  await leo.look();
  assert.match(leo.last(), /that costs \$6\. \$54 is back with you\.$/);
  assert.deepEqual([await jun.purse(), await leo.purse(), await ida.purse()], [2006, 1994, 2000]);
});

test("more offers than one call can pay: nobody is told their money is back before it is", async () => {
  const c = lamp(), crowd = Array.from({ length: 12 }, (_, i) => `0x${String(i + 1).repeat(40).slice(0, 40)}`);
  for (const who of crowd) { c.fund(who, 60_000_000n); offers(c, who, 1, 60, 30); }
  offers(c, PEOPLE.ana, 1, 60, 25, "Ana");
  const ana = await phone(c, "ana");
  opened(c);
  await ana.look();
  await yes(ana, "Finish the sale");
  assert.match(ana.last(), /\$60 comes next\.$/);
  assert.equal(await ana.purse(), 1940);
  await yes(ana, "Pay the rest");
  assert.equal(await ana.purse(), 2000);
  await ana.say("#1");
  assert.match(ana.last(), /\$60 is back with you\.$/);
  assert.ok(crowd.length + 1 < MOST_OFFERS);
});

test("without the clock it says when it opened and sends the person to the page", async () => {
  const c = lamp([["ana", 35], ["leo", 50]]), clock = new PretendClock(), jun = await phone(c, "jun", { clock });
  clock.works = false;
  until(c, OPENS + 600);
  await jun.look();
  assert.match(jun.last(), /^Tall lamp\. It opened .+\. See it: https:.*#lot=1$/);
  assert.deepEqual(jun.titles(), []);
  clock.works = true;
  await jun.look();
  assert.match(jun.last(), /Leo has the best of 2: \$50/);
  clock.works = false;
  const n = jun.said.length;
  await jun.restart();
  assert.equal(jun.said.length, n); // it was told already, and better
});

test("an old button opens the thing as it is now, and a lost send is told as it is", async () => {
  const c = at("start"), p = await phone(c, "you");
  await p.say(LINK);
  await p.say("240");
  c.failNext = new ChainError({ code: "declined" });
  await p.press("Yes");
  assert.equal(p.last(), "The app said no. Nothing moved.");
  assert.equal(await p.purse(), 2000);
  c.fund(PEOPLE.you, -1_940_000_000n);
  await p.say("240");
  assert.equal(p.last(), "You have $60 and need $400. Nothing moved.");
  c.fund(PEOPLE.you, 1_940_000_000n);
  await p.say("240");
  c.advance(2 * DAY);
  await p.press("Yes");
  assert.equal(p.last(), "That’s closed now. Nothing moved.");
  await p.say("240");
  assert.match(p.last(), /Tomas|It’s open/);
  await p.say("#99");
  assert.equal(p.last(), "Nothing has that number.");
});

test("what was offered on the page is known in the chat, and what the chat offered is known after a restart", async () => {
  const c = at("start"), p = await phone(c, "you");
  await p.world().show(GUITAR);
  const full = p.world().state.get().full;
  assert.ok(full && full !== "gone");
  c.as(PEOPLE.you).run(await p.world().seal(full, 222_000_000n, "Ro")); // the page closed before it could keep it
  await p.restart();
  await p.say("guitar");
  assert.match(p.last(), /Yours: \$222\.$/);
});

test("a seller of two things and a buyer with two offers are asked which one", async () => {
  const c = emptyTown(START);
  for (const name of ["Tall lamp", "Red stool"]) putUp(c, "jun", { name, floor: 20, hold: 60, opensAt: OPENS, collectBy: COLLECT });
  offers(c, PEOPLE.ana, 1, 60, 30, "Ana");
  offers(c, PEOPLE.ana, 2, 60, 30, "Ana");
  const ana = await phone(c, "ana");
  await ana.say("$45");
  assert.deepEqual([ana.last(), ana.titles()], ["Which one?", ["Tall lamp", "Red stool"]]);
  await ana.say("45 for the stool");
  await ana.say("yes");
  assert.equal((await lot(c, 2)).state, "selling");
  await ana.say("stool");
  assert.match(ana.last(), /Yours: \$45/);
});

test("the chat’s words stay plain", async () => {
  const c = lamp([["ana", 35]]), ana = await phone(c, "ana"), jun = await phone(c, "jun");
  opened(c);
  for (const p of [ana, jun]) { await p.look(); await p.say("help"); await p.say("what now?"); }
  await yes(ana, "Get my $25 back");
  until(c, COLLECT);
  for (const p of [ana, jun]) await p.look();
  for (const { text, options } of [...ana.said, ...jun.said]) {
    assert.doesNotMatch(text.replace(/https:\S+/g, ""), /[!\u2014]|'|contract|Paseo|account/i);
    if (!options.some((o) => o.title === "Yes")) assert.doesNotMatch(text, /CASH/);
    for (const o of options) assert.ok(o.title.split(" ").length <= 4, o.title);
  }
});
