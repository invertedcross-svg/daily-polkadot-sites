// The product's chat on the fakes: the whole of a claim, from three phones, with no page.
import assert from "node:assert/strict";
import { test } from "node:test";
import { lockCall, readLoan, rules, type World } from "../chain/deposits.ts";
import { FakeContract } from "../chain/fake.ts";
import { localStore } from "../chain/host.ts";
import { DEALS, PEOPLE, WORDS, phoneOf, sampleBook, type Name } from "../demo/sample.ts";
import { UNIT } from "../domain/cash.ts";
import { ANSWER, SETTLE } from "../domain/deposit.ts";
import { termsOf } from "../domain/link.ts";
import { at } from "../domain/when.ts";
import { emptyBook, type Book } from "../state/book.ts";
import { Bot } from "./bot.ts";
import { Log } from "./log.ts";
import { HOME, makeScript } from "./script.ts";

function town() {
  const c = new FakeContract<World>(rules, at(2027, 1, 1, 10));
  for (const who of Object.values(PEOPLE)) c.fund(who, 900n * UNIT);
  c.as(PEOPLE.priya).run(lockCall({ ...DEALS.trailer, terms: termsOf(DEALS.trailer) }));
  const phone = async (who: Name, book: Book = sampleBook(who)) => {
    const desk = await phoneOf(c, who, book);
    const said: { text: string; options: string[] }[] = [];
    const bot = new Bot({
      script: makeScript(() => desk.books.read(), desk), store: localStore(null), log: new Log(), memoryKey: `t ${who}`, contract: async () => c.as(PEOPLE[who]), canSign: () => true,
      openPage: async () => undefined, registerRoom: async () => who, notify: async () => undefined,
      post: async (_r, text, options) => { said.push({ text, options: options.map((o) => o.id) }); },
    });
    await bot.start({ source: HOME.source, id: who });
    await bot.tick();
    return { look: () => bot.tick(), say: (t: string) => bot.onText(who, t), last: () => said.at(-1)!.text, options: () => said.at(-1)!.options, count: () => said.length };
  };
  const purse = async (who: Name) => (await c.as(PEOPLE[who]).cash())! / UNIT;
  return { c, phone, purse, loan: () => readLoan(c, 1) };
}

test("a claim from words to settled, with no page", async () => {
  const t = town();
  const [dan, priya] = [await t.phone("dan"), await t.phone("priya")];
  assert.deepEqual(dan.options(), ["fine 1", "wrong 1"]);
  await dan.say(`40 ${WORDS}`);
  await dan.say("1");
  assert.equal(await t.purse("priya"), 860n);
  await priya.look();
  assert.match(priya.last(), new RegExp(`Dan asks for \\$40 for the trailer. “${WORDS}” The other \\$110`));
  await priya.say("25");
  await priya.say("yes");
  await dan.look();
  assert.deepEqual(dan.options(), ["accept 1"]);
  await dan.say("1");
  await dan.say("1");
  assert.deepEqual([await t.purse("dan"), await t.purse("priya")], [925n, 875n]);
  const n = dan.count();
  await dan.look();
  assert.equal(dan.count(), n); // what the answer told is not told again
});

test("a silent borrower: the decider is asked after two days, and picks a sum", async () => {
  const t = town();
  const [dan, sam] = [await t.phone("dan"), await t.phone("sam")];
  await dan.say("40 broken light");
  await dan.say("1");
  const n = sam.count();
  await sam.look();
  assert.equal(sam.count(), n);
  await sam.say("30");
  assert.doesNotMatch(sam.last(), /Final/);
  t.c.advance(ANSWER);
  await sam.look();
  assert.match(sam.last(), /hasn’t answered/);
  await sam.say("41");
  assert.match(sam.last(), /The most is \$40/);
  await sam.say("30");
  await sam.say("1");
  assert.equal((await t.loan()).paid, 30n * UNIT);
});

test("silence all round: it is the borrower’s again, one tap away", async () => {
  const t = town();
  const [dan, priya] = [await t.phone("dan"), await t.phone("priya")];
  await dan.say("150 never came back");
  await dan.say("1");
  t.c.advance(SETTLE);
  await priya.look();
  assert.deepEqual(priya.options(), ["back 1"]);
  await priya.say("1");
  await priya.say("1");
  assert.equal(await t.purse("priya"), 900n);
});

test("words too long, a sum too high, or no sum at all get a useful answer", async () => {
  const t = town();
  const dan = await t.phone("dan");
  for (const [text, want] of [["hello", /Type a sum/], ["151 light", /The most is \$150/], ["40", /With a photo/], ["40 the whole left side is scratched badly", /Use the page/]] as const) {
    await dan.say(text);
    assert.match(dan.last(), want);
  }
  const bare = await t.phone("dan", emptyBook());
  await bare.say("40 broken light");
  assert.match(bare.last(), /Use the page/);
  const eve = await t.phone("ida", emptyBook());
  await eve.say("hi");
  assert.match(eve.last(), /Lend something/);
});

test("a loan from the first word to the money down, with no page", async () => {
  const t = town();
  const [dan, noor] = [await t.phone("dan"), await t.phone("noor", emptyBook())];
  await dan.say("lend the drill to Noor");
  assert.match(dan.last(), /lend the drill to Noor 100/);
  await dan.say("Lend the drill to Noor, $100, Sunday 6 pm");
  assert.match(dan.last(), /^Send this to Noor\. .*Sam decides\.\nhttps:/);
  const link = dan.last().split("\n")[1]!;
  await dan.say(link);
  assert.match(dan.last(), /your own link/);
  await noor.say(link);
  assert.match(noor.last(), /^Put \$100 down for the drill\? A contract holds it, not Dan\. It’s yours again Sunday, 6\u00a0pm\. .*or Sam decides\.$/);
  await noor.say("yes");
  assert.equal(await t.purse("noor"), 800n);
  await noor.look();
  assert.match(noor.last(), /\$100 is down for the drill/);
  await noor.say(link);
  assert.match(noor.last(), /already used/);
  await noor.say("#lend=broken");
  assert.match(noor.last(), /missing/);
  await dan.look();
  assert.match(dan.last(), /Noor put down \$100 for the drill/);
});

test("“why?” gets what the lender said, and the lender hears once more before it is too late", async () => {
  const t = town();
  const [dan, priya] = [await t.phone("dan"), await t.phone("priya")];
  t.c.advance(at(2027, 1, 3, 15, 30) - t.c.now());
  await dan.look();
  assert.match(dan.last(), /After that you can’t ask/);
  await dan.say(`40 ${WORDS}`);
  await dan.say("1");
  await priya.look();
  await priya.say("why?");
  assert.match(priya.last(), new RegExp(`Dan says: “${WORDS}” Type what’s fair, from \\$0 to \\$40`));
});
