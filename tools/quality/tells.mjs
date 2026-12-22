#!/usr/bin/env node
// Finds the visible signs of machine-made design in a built app.
//   node tools/quality/tells.mjs <app-dir> <out-dir> [--enforce]
// Reads <out-dir>/dom/*.json (format: tools/quality/probe.mjs) and the app's source.
// Writes <out-dir>/lint/tells.json and tells.md. Ids are looked up in design/tells.md.
//
// How a build is judged (GATE below):
//   1. Any hit on a `block` rule blocks.
//   2. Otherwise tells are counted per screen by cause. A cause is one design decision: a cream
//      ground trips S01, S02 and S28 at once and still counts as one.
//   3. `note` rules are printed and never counted.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

export const GATE = {
  fold: 3, // distinct causes inside the first phone viewport of the default state
  screen: 5, // distinct causes on any one screen
  source: 5, // distinct causes found in source only (motion and code habits, unreached strings)
  maxExcuses: 5,
};

// id: [level, cause, name, what to do instead]
export const RULES = {
  // Retired looks. These block on their own and cannot be excused.
  R1: ["block", "ground", "Retired look: paper object on cream", "Change the ground first (white, cool pale, mid-tone, saturated or deep), then rebuild the main object as the native control for the job: list, table, form or board."],
  R2: ["block", "ground", "Retired look: dark poster", "Put the working tool on the first screen, on a ground with a visible hue. Show any photo without a scrim, with the text beside or below it."],

  S01: ["block", "ground", "Cream ground with serif display or terracotta accent", "Take the ground from the subject's own materials: a full color, or plain white. Then choose the display face again for the new ground."],
  S02: ["count", "ground", "Cream, green and serif", "Move the ground off cream. Keep the green only if it belongs to the subject."],
  S03: ["count", "ground", "Near-black with one acid or vermilion accent", "Give the ground a visible hue and give a second color its own job."],
  S04: ["count", "display", "Near-black, giant heavy headline, one bright button", "Let the working product fill the first screen and set the headline at a third of its size."],
  S05: ["count", "costume", "Broadsheet costume: hairlines, square corners, serif", "Keep rules only between rows of data. Separate the rest with space."],
  S06: ["count", "costume", "Invented print metadata", "Delete it, or show a real value the product holds: a date, an amount, a block number."],
  S07: ["count", "costume", "Interface dressed as a paper object", "Build the native control for the job. Carry the subject through color, type and the words."],
  S08: ["count", "costume", "Tilted stamp, tag or sticker", "Set it straight and state the fact once in running text."],
  S09: ["count", "texture", "Grid, dot or graph-paper background", "Leave the ground a flat color, or use an image that carries information."],
  S10: ["count", "edges", "Neo-brutalist kit: thick black borders, hard shadows", "Keep one heavy edge on the main control and drop the offset shadows."],
  S11: ["count", "mono", "Monospace outside code", "Use the text face with font-variant-numeric: tabular-nums. Keep mono for hashes and addresses."],
  S12: ["count", "mono", "Code syntax as decoration", "Write the plain word."],
  S13: ["count", "costume", "Fake window chrome", "Show the live component or a real screenshot."],
  S15: ["count", "metaStrings", "Meta strings joined with middle dots or dashes", "Put one fact on each line, or write one sentence."],
  S16: ["note", "accent", "Emerald accent", "Take the accent from the subject and compare it with the last builds."],
  S17: ["count", "ground", "Slate or navy ground, or espresso with orange", "Choose a ground from the subject. Navy and brown are the usual substitutes for black."],
  S20: ["count", "texture", "Grain or noise overlay", "Remove it. Use texture only when it comes from a real image."],
  S21: ["count", "costume", "Handwriting face or scrapbook props", "Use the text face. Draw one real mark if the product needs a hand in it."],
  S22: ["note", "display", "Drop cap or vertical text", "Set the text horizontally at reading size unless it labels an axis."],
  S23: ["count", "costume", "Drafting props: box-drawing, crosshairs, corner brackets", "Delete them and leave the space empty."],
  S24: ["count", "display", "Highlighter or outlined text in a heading", "Set the whole heading one way and make it larger."],
  S26: ["count", "metaStrings", "Fake telemetry: LIVE chip or clock", "Show time or status only where the feature uses it."],
  S28: ["count", "ground", "Paper ground with one saturated accent", "Use a ground that is a color in its own right or plain white, and give two hues separate jobs."],
  S29: ["count", "display", "Serif display with mono or typewriter garnish", "Use one family over a wide range of sizes, with tabular figures from that family."],
  S36: ["count", "cover", "First screen is a cover with nothing to operate", "Put the product's main control on the first screen, already holding a sample to change."],

  T01: ["count", "display", "Inter, Roboto or system face with no type scale", "Keep the face, then set four or more sizes with a 3:1 range and tighten the largest."],
  T02: ["count", "display", "Default tasteful sans", "Try three faces from the dealt type class on the real headline and pick one not on this list."],
  T03: ["count", "display", "Default display serif", "Use the type class the direction dealt. If it is serif, pick one drawn for text sizes and not on this list."],
  T04: ["count", "display", "Serif headline over sans body", "Use one family at two very different sizes, or two sans faces of clearly different width."],
  T05: ["block", "accentWord", "Part of a heading styled differently", "Set the whole heading in one style. Move the emphasis into size or the line break."],
  T06: ["count", "display", "Oversized italic serif headline", "Set it roman."],
  T07: ["count", "headline", "Display-size headline runs four or more lines", "Cut it to 3 to 5 words, or set the long line at about 28px."],
  T08: ["block", "accentWord", "Gradient text", "Use one solid ink."],
  T09: ["block", "eyebrow", "Small label directly above a heading", "Delete the label. If it holds a fact the heading lacks, put the fact in the heading."],
  T10: ["count", "eyebrow", "Tiny tracked uppercase labels", "Sentence case, same face, no tracking, one step smaller than body."],
  T11: ["count", "steps", "Numbered 1-2-3 explainer", "Delete the steps and make the first control obvious. Number only what the person does in order inside the tool."],
  T12: ["note", "scale", "Flat type scale", "Make one thing on the screen three times the size of the body text."],
  T13: ["count", "scale", "Tracking too tight or too loose", "Use about -0.02em at 40px and 0 at 16px."],
  T14: ["count", "scale", "Text under 12px", "Set a 13px floor and delete labels until it fits."],
  T15: ["count", "display", "Font named in CSS but not loaded", "Self-host the file, or remove the name and design for the system face."],

  C01: ["count", "accent", "Violet or indigo gradient", "Use one flat color with a job."],
  C02: ["count", "accent", "Violet main button", "Take the action color from the subject."],
  C03: ["count", "texture", "Blurred blob or orb", "Remove it and leave a flat ground."],
  C04: ["count", "texture", "Glass panel over nothing", "Use a solid surface. Keep blur for a bar that content scrolls under."],
  C05: ["count", "texture", "Colored glow", "Separate layers by lightness."],
  C06: ["count", "accent", "Neutral page with one blue button", "Let color carry content (a state, a chart, a photo) and set the button in ink."],
  C10: ["count", "accent", "Stock Tailwind or Coolors swatches", "Mix the values yourself in OKLCH from the subject's main color."],
  C11: ["count", "texture", "Gradient fill on buttons", "Use a flat fill."],

  L01: ["count", "template", "Centered hero stack", "Left-align the text and start with the control people came for."],
  L02: ["count", "template", "Same section composition repeated", "Merge the repeated sections into one real screen that shows the thing working."],
  L03: ["note", "length", "Default page over 5 phone screens long", "Keep the tool plus one screen. Move reference text behind a link."],
  L04: ["count", "template", "Stock landing-page sections", "Keep only sections that answer a question the user has before the first tap."],
  L05: ["count", "boxes", "Row or column of equal cards", "Use a plain list with dividers, or one large item and the rest as text."],
  L06: ["count", "boxes", "Whole screen inside one card", "Remove the card and run the tool to the screen edges."],
  L07: ["count", "template", "Row of stat numbers", "Put the number in the sentence it proves."],
  L08: ["count", "steps", "\"How it works\" section", "Delete the section and make the first control obvious."],
  L09: ["count", "boxes", "Everything boxed", "Group by space and alignment, with one rule where the content changes."],
  L11: ["count", "boxes", "Cards inside cards", "Keep one level of box and use dividers inside it."],
  L13: ["count", "template", "FAQ section", "Answer the one real question next to the control that raises it."],
  L14: ["count", "template", "Closing call to action repeats the first button", "End when the content ends."],
  L17: ["count", "template", "Scroll hint", "Let the next block show at the bottom edge."],
  L19: ["block", "hole", "A hole in the middle of a phone screen", "Compose the screen for its height: enlarge the thing the screen is about until it meets the controls, or bring the controls up to it. Pinning buttons to the bottom of a short screen is what leaves the hole."],
  L18: ["block", "desktopColumn", "Desktop is the phone column", "Compose the screen for the width: put the thing the screen is about (the grid, the day, the picture) beside its controls. A page meant as one reading column is excused in quality.json, lint.allow, with the reason."],

  K02: ["count", "edges", "Hairline border plus soft shadow on the same card", "Keep the border or the shadow, never both."],
  K03: ["count", "edges", "Colored stripe on one side of a card", "Use a background tint, or a word that says what the note is."],
  K04: ["count", "iconTile", "Icon in a tinted square above a heading", "Set the icon beside the text at text height, or remove it."],
  K05: ["count", "iconTile", "Emoji or sparkle as icon", "Use a word, or one drawn icon set."],
  K06: ["count", "eyebrow", "Pill badge above the headline", "Remove it."],
  K08: ["note", "edges", "Every button a full pill, or one radius everywhere", "Set radii by role: small on small parts, larger on large ones, square where the direction says so."],
  K09: ["count", "chips", "Chip soup", "Write the state as plain text in the row and mark only the one that needs action."],
  K13: ["count", "heroPair", "Filled and outlined button pair in the hero", "Keep one action. Load the sample into the tool so no second button is needed."],
  K14: ["count", "states", "No focus or pressed style", "Add :focus-visible and :active styles to every control."],
  K20: ["block", "offLook", "A control that cannot be used looks like one that can", "Give it a look of its own while it is off: lighter ink and a lighter or dashed edge. The same goes for a button that is waiting on a send. Keep its words readable."],
  K21: ["block", "cramped", "A label squeezed into its button", "Leave 8px or more between a label and its button's edge on each side: narrow what sits beside it, shorten the label, or let the row wrap."],
  K19: ["block", "nativeField", "The browser's own date or time field", "The browser draws it in the device's format (30/11/2026, 14:30), which will not match the dates the product writes beside it. Use the product's own control: the squares it already draws, a strip of days, a row of times. A date years away is excused in quality.json, lint.allow, with the reason."],

  M01: ["count", "entrance", "Same fade-and-rise on many elements", "Show content at once. Animate only the thing the person just changed."],
  M03: ["count", "hover", "Hover lift", "Replace it with an :active pressed state."],
  M04: ["count", "hover", "transition: all", "Name the property and give presses a shorter time than sheets."],
  M05: ["count", "bounce", "Overshoot easing", "Use an ease-out with no overshoot."],
  M06: ["count", "loop", "Marquee", "Use a still row, or one the person can swipe."],
  M07: ["count", "loop", "Headline types itself", "Print the line."],
  M08: ["count", "loop", "Numbers count up on load", "Show the number. Animate only between two values the user caused."],
  M09: ["count", "loop", "Endless decorative animation", "Stop it. Start movement from a tap or a state change."],
  M11: ["block", "states", "Animation too short to see", "Give it at least 80 ms. If a script reads the time from CSS, parse both ms and s: the build rewrites 100ms as .1s."],
  M12: ["block", "states", "The core moment does not move", "Nothing changed in two seconds of frames. Make the state marked motion play its moment in the built page, or pick the instant or cut personality and mark no state as motion."],
  M13: ["block", "states", "The layout jumps during the core moment", "A control moved and came back while the moment played. Keep the space of anything that hides for a moment (visibility, not display), so nothing under the thumb moves."],
  M10: ["count", "states", "No reduced-motion handling", "Add a prefers-reduced-motion rule that swaps movement for an instant change."],

  I01: ["count", "mock", "Mock of the product drawn inside the page", "Embed the live component and let people use it there."],
  I02: ["count", "mock", "Screenshot or device tilted in 3D", "Show it flat, cropped to the part that matters."],
  I05: ["count", "photoScrim", "Photo behind text with a scrim", "Show the photo uncovered and set the text beside or below it."],
  I06: ["count", "texture", "Quantity drawn as rows of identical marks", "Set the number large. Use marks only when each one can be tapped or differs."],
  I08: ["count", "texture", "Decorative stripes", "Use a flat color."],

  W01: ["block", "headline", "Two-beat headline", "Write one name or one claim of 3 to 6 words."],
  W02: ["count", "contrast", "\"Not X, Y\" construction", "State Y and delete the rest."],
  W03: ["count", "contrast", "\"Without the X\", \"no X, no Y\"", "Say what is there. Drop what is absent unless people would look for it."],
  W04: ["count", "contrast", "Three-part list in a heading", "Name the one that matters."],
  W05: ["count", "dash", "Em dash, or a spaced dash used as one", "Use a period, a comma or a shorter sentence."],
  W06: ["count", "vocabulary", "Hype vocabulary", "Replace the word with the fact it stands for: a time, an amount, a step."],
  W08: ["count", "headline", "Heading written as a sentence with a full stop", "Use a noun phrase or the control's own label, with no period."],
  W09: ["count", "vocabulary", "Calm-virtue vocabulary", "Delete the adjective and give the fact that would prove it."],
  W13: ["count", "contrast", "Staged reveal", "State it."],
  W14: ["count", "buttons", "Generic button label", "Verb and object: \"Add a plant\"."],
  W15: ["count", "buttons", "Arrow glued to a link or button", "Use the words alone."],
  W16: ["count", "smallPrint", "Reassurance in small print by a button", "Delete it and let the tool prove it."],
  W17: ["count", "stockStates", "Stock empty state", "Show the first row to fill, or a sample the person can replace."],
  W18: ["count", "stockStates", "Vague or cute error", "Say what failed and the fix, in one line."],
  W19: ["count", "casing", "Title Case On Labels", "Use sentence case."],
  W20: ["count", "explaining", "Helper line under controls, or text about the interface", "Fix the label so no note is needed, then delete the note."],
  W21: ["count", "explaining", "First line restates the heading", "Delete the line. Keep one only if it holds a new fact."],
  W22: ["count", "explaining", "Mechanism explained in the interface", "Show the label and the value. Put the method on the separate explain page."],
  W23: ["count", "contrast", "Colon-led explanation", "Keep the second half."],
  W24: ["count", "explaining", "Aside in brackets in a label or heading", "Drop the aside, or make it a real option."],
  W25: ["count", "vocabulary", "Stacked hedges", "State it once with the real margin: \"within 10 minutes\"."],
  W27: ["count", "buildNotes", "Build notes shown to users", "Move it to the README. Keep at most one plain line on where private data stays."],
  W28: ["count", "contrast", "Closing quip", "Stop at the last fact."],
  W29: ["count", "smallPrint", "Footer sign-off", "Keep a legal line or nothing."],
  W31: ["count", "headline", "Greeting as a title", "Name the page, or show today's answer."],
  W32: ["count", "contrast", "False range (\"whether you're X or Y\")", "Name the one user."],
  W33: ["count", "contrast", "Trailing \"-ing\" benefit", "End the sentence at the fact."],
  W34: ["count", "buttons", "Button of five or more words", "Cut the label to a verb and an object."],
  W35: ["count", "template", "Section heading that fits any site", "Name what the section holds, or remove the heading."],
  W36: ["count", "vocabulary", "Reassurance or exclamation mark", "Confirm the result: \"Saved to Tuesday\"."],

  X01: ["note", "code", "Comments that name each block", "Strip comments at build."],
  X02: ["block", "code", "Generator signature", "Remove it."],
  X03: ["count", "code", "Starter leftovers: title, icon or description", "Set the product's own title, icon and description."],
  X06: ["count", "code", "Link that goes nowhere", "Wire it, or remove it."],
  X07: ["block", "code", "Template or chat residue", "Replace it with real copy."],
  X09: ["count", "code", "100vh on a phone page", "Use 100svh or 100dvh."],
};

// What a direction.json contract may choose on purpose. Retired looks are never waived.
const WAIVE = {
  type: {
    bitmap: ["S11", "S12", "S29", "T10"], system: ["T01"], serif: ["T04", "T06"], comic: ["S21"], lettering: ["S21", "S24"],
  },
  motion: { spring: ["M05"], continuous: ["M09"], instant: ["M12"], cut: ["M12"] },
  explain: { E3: ["M09"] },
  language: {
    B04: ["T01"], B09: ["S09", "S23"], B13: ["S21"], B14: ["S10"], B20: ["I05"], B23: ["S11", "S12", "S29", "K08"], B24: ["S10", "S13", "C11"],
    B25: ["T01"], B26: ["S10", "T01"], B29: ["I08"], B30: ["S21", "S24"],
  },
  layout: { A09: ["S09"], A13: ["T12"], A17: ["L07"], A30: ["S11", "S12", "S29"], A31: ["T07"], A35: ["L07"] },
};

// ---------- word and font lists ----------
const FONTS = {
  first: ["inter", "roboto", "open sans", "lato", "arial", "helvetica", "helvetica neue", "system-ui", "-apple-system", "blinkmacsystemfont", "segoe ui", "poppins", "montserrat"],
  sans: ["geist", "geist sans", "space grotesk", "plus jakarta sans", "dm sans", "manrope", "outfit", "sora", "syne", "bricolage grotesque", "mona sans", "instrument sans", "cal sans"],
  serif: ["instrument serif", "fraunces", "playfair display", "newsreader", "cormorant", "cormorant garamond", "dm serif display", "dm serif text", "lora", "crimson pro", "crimson text", "spectral", "recoleta", "young serif", "bodoni moda"],
  otherSerif: ["literata", "gloock", "georgia", "times", "times new roman", "merriweather", "eb garamond", "libre baskerville", "source serif 4", "source serif pro", "pt serif", "noto serif", "ui-serif", "serif", "new york"],
  heavy: ["anton", "bebas neue", "oswald", "archivo black", "big shoulders display", "league gothic", "impact", "arial black", "dela gothic one"],
  hand: ["caveat", "kalam", "patrick hand", "permanent marker", "gochi hand", "reenie beanie", "shadows into light"],
  system: ["system-ui", "-apple-system", "blinkmacsystemfont", "segoe ui", "arial", "helvetica", "helvetica neue", "georgia", "times", "times new roman", "serif", "sans-serif", "monospace", "ui-monospace", "ui-serif", "ui-sans-serif", "ui-rounded", "menlo", "consolas", "courier", "courier new", "sfmono-regular", "impact", "arial black", "verdana", "tahoma", "trebuchet ms", "new york", "cursive", "fantasy", "math", "emoji"],
};
const MONO = /\bmono\b|monospace|courier|consolas|menlo|special elite|american typewriter|nanum gothic coding/i;
const HYPE = ["seamless", "seamlessly", "effortless", "effortlessly", "elevate", "unlock the power", "unlock your", "unleash", "empower", "supercharge", "turbocharge", "streamline", "revolutionize", "revolutionary", "reimagine", "reimagined", "transform your", "game-changer", "game-changing", "cutting-edge", "state-of-the-art", "next-generation", "next-level", "world-class", "best-in-class", "enterprise-grade", "industry-leading", "battle-tested", "blazing-fast", "lightning-fast", "all-in-one", "one-stop", "holistic", "bespoke", "unparalleled", "synergy", "delve", "tapestry", "myriad", "plethora", "meticulous", "pivotal", "vibrant", "nestled", "boasts", "level up", "take control", "peace of mind",
  "in today's fast-paced world", "in the ever-evolving", "say goodbye to", "look no further", "at your fingertips", "in just a few clicks", "made simple", "made easy", "designed with you in mind", "built for the modern", "the future of", "join thousands", "imagine a world", "let that sink in", "deep dive", "at the end of the day", "it's worth noting", "a wide range of", "plays a key role", "stands as", "no strings attached", "we've got you", "the way it should be", "so you don't have to", "does the math for you", "everything you need", "nothing you don't"];
const CALM = ["honest", "honestly", "calm", "calmly", "quiet", "quietly", "gentle", "gently", "thoughtful", "thoughtfully", "intentional", "deliberate", "genuinely", "truly", "simply", "simple", "plainly", "humble", "unhurried", "crafted", "handmade", "at a glance", "at your own pace"];
const STOCK_HEADINGS = ["features", "how it works", "why choose us", "why it works", "our mission", "get in touch", "frequently asked questions", "faq", "what you get", "the details", "the basics", "ready to get started", "about this tool", "good to know", "a note on accuracy", "the idea", "the problem", "the solution", "what changes"];
const PAPER = new Set(["receipt", "ticket", "stub", "stamp", "postmark", "indexcard", "punchcard", "punch", "ledger", "certificate", "cert", "envelope", "postcard", "clipboard", "passport", "manila", "perforated", "perforation", "perf", "tearoff", "tear", "torn", "hanko", "placard", "scorecard", "coupon", "docket"]);
const PROPS = new Set(["crosshair", "reticle", "registration", "regmark", "dither", "halftone", "crop", "cropmark"]);
const MOCK = /(?:^|-)(?:mock|mockup|phone|device|screenshot|preview|frame)(?:-|$)/i;

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/'/g, "['\u2019]");
const listRx = (list) => new RegExp(`(?<![\\w-])(?:${list.map(esc).join("|")})(?![\\w-])`, "gi");
const HYPE_RX = listRx(HYPE), CALM_RX = listRx(CALM);

// ---------- sentence patterns; input is one block of visible text ----------
export const PAT = {
  twoBeat: /^[^.!?]{2,45}(?:[.!]\s+|(?<=[a-z]{2})[.!](?=[A-Z][a-z]))[^.!?]{2,45}[.!]?$/,
  fragmentTriple: /^(?:[A-Z][\w'\u2019 -]{1,20}\.\s*){3,}$/,
  negation: /\bnot (?:just|only|merely)\b[^.;]{2,50}[,;.]\s*(?:but|it|just)\b|\b(?:isn|aren|doesn|don)['\u2019]t\s[^.,;]{2,50}[.,;]\s*(?:it|they|this)(?:['\u2019](?:s|re))\s|\bless \w+, more \w+|\bmore than just\b|^not (?:a|an|another) [^.]{2,40}\.\s/i,
  without: /\bwithout the\s\w+|\b(?:none of the|no more)\s\w+/i,
  noRun: /\bno [\w -]{2,24}[,.]\s*(?:and )?no [\w -]{2,24}/i,
  tricolon: /\b[\w'\u2019-]+(?:\s[\w'\u2019-]+)?,\s[\w'\u2019-]+(?:\s[\w'\u2019-]+)?,?\s(?:and|or)\s[\w'\u2019-]+/i,
  reveal: /\b(?:the (?:result|catch|best part|trick|answer|idea|point)|one thing|here['\u2019]s (?:the thing|how|why|what))\s*[?:]/i,
  colon: /^[^:]{12,60}:\s+[a-z][^:]{12,}$/,
  aside: /\([^)]*\s[^)]*\s[^)]*\)/,
  ing: /,\s(?:ensuring|making|helping|allowing|letting|giving|keeping|turning|leaving|saving)\b/i,
  range: /\bwhether you(?:['\u2019]re| are)\b[^.]*\bor\b/i,
  hedge: /\b(?:can help|may help|might|could potentially|roughly|approximately|typically|usually|generally|in most cases|in many cases|tends? to|just a guide|as a guide)\b/gi,
  candour: /\b(?:honest(?:ly)?|to be (?:clear|fair)|the truth is|no (?:fluff|nonsense|tricks|gimmicks|catch)|plain and simple)\b/i,
  quip: /\b(?:that['\u2019]s (?:it|all|the (?:point|whole idea|idea))|nothing (?:more|else)|and that['\u2019]s (?:ok(?:ay)?|it))[.!]?$/i,
  mechanism: /\b(?:we|it|this|the (?:app|tool|contract|chain|page))\s(?:then\s)?(?:takes?|uses?|calculates?|multipl(?:y|ies)|compares?|looks? at|works? out|computes?|checks? that|encrypts?|hashes|stores?)\b/i,
  docMeta: /\b(?:[Vv]ol(?:ume)?\.?|VOL\.?|[Ii]ssue|[Ee]dition|[Ff]olio|[Pp]late|[Ff]ig\.|[Ss]heet|[Bb]atch|[Nn]o\.|N[\u00ba\u00b0])\s*(?:[Nn]o\.?\s*)?#?\s*(?:\d{1,4}|[IVXL]{1,5})\b(?!\s*(?:%|px|min|hour|day))|\u2116\s*\d/,
  docSerial: /\b[A-Z]{2,5}-[A-Z0-9]{2,5}-[A-Z0-9]{2,5}\b|\bREV\.?\s[A-Z0-9]\b|\bREF\.?\s[A-Z0-9-]{3,}/,
  codeDecor: /(?:^|\s)\/\/\s?[A-Za-z]|<\/>|(?:^|\s)~\/\w|^\$\s[a-z]|^\[\s?\d{2}\s?\]|\b[A-Z]{3,}_[A-Z]{3,}\b/,
  middleDot: /\S\s[\u00b7\u2022]\s\S/,
  wordDash: /\b[A-Z][A-Z0-9]{2,}(?:\s[A-Z0-9]{2,})*\s[\u2014\u2013-]\s[A-Za-z]/,
  boxDrawing: /[\u2500-\u257f]{2,}/,
  liveClock: /^\W*(?:live\W*(?:\d{1,2}:\d{2}(?::\d{2})?\s*(?:am|pm)?)?|now\W+\d{1,2}:\d{2}.*)$/i,
  arrow: /[\p{L}\p{N}]\s*[\u2192\u2197\u00bb]\s*$/u,
  stat: /^\s*[$\u00a3\u20ac]?\d[\d.,]*\s*(?:\+|%|x|k|m|b)?\+?\s*$/i,
  cta: /^(?:get started(?: (?:now|today|free|for free))?|learn more|submit|click here|continue|explore(?: now)?|discover more|try (?:it )?(?:now|free)|start (?:now|today))\W*$/i,
  smallPrint: /\b(?:no (?:credit card|card|sign-?up|account|login|download|install(?:ation)?|ads?|tracking)(?: (?:required|needed))?|free forever|cancel any ?time|takes? (?:\d+|two|a few) (?:seconds|minutes?))\b/i,
  vagueError: /\b(?:something went wrong|an? (?:unexpected )?error occurred|please try again(?: later)?|oops|uh[- ]?oh|invalid input)\b/i,
  empty: /\b(?:no \w+(?: \w+)? yet|nobody yet|nothing (?:here|to see)(?: here)?(?: yet)?(?=\W*$)|get started by \w+ing|your \w+ will (?:appear|show up) here)\b/i,
  greeting: /^\s*(?:welcome(?: back)?|good (?:morning|afternoon|evening)|hey|hi)\b[^.?]{0,30}[!,.]?$/i,
  onDevice: /\b(?:runs?|processed|calculated|stored|saved|stays?|happens|works?) (?:entirely |only |locally )?(?:in|on) (?:your|the|this) (?:browser|device|phone)\b/i,
  leakage: /\b(?:runs? (?:entirely |only |locally )?in (?:your|the) browser|client-?side|local ?storage|web ?assembly|no (?:server|backend|build step)|single[- ]file|smart contract)\b/i,
  selfTalk: /\b(?:this (?:page|section|tool|app|site|screen) (?:shows|helps|lets|explains|is (?:designed|built|made))|below(?:,)? you(?:['\u2019])ll find|here are \d+|simply (?:tap|enter|type|choose))\b/i,
  cheer: /\b(?:don['\u2019]t worry|you['\u2019]re all set|you['\u2019]ve got this|great job|well done)\b|\w!(?:\s|$)/i,
  signOff: /\b(?:(?:made|built|crafted) (?:with|by|in) |with (?:love|care) )/i,
  scroll: /\bscroll (?:to|down|for)\b|^scroll$|\bexplore below\b/i,
  residue: /\b(?:certainly!|i hope this helps|as an ai\b|lorem ipsum|john doe|jane doe|acme(?: inc)?\b|m@example\.com|123 main st)|\[(?:company|your|product) ?(?:name)?\]|\{\{\s*\w+\s*\}\}/i,
};
const EMOJI = /(?![\u00a9\u00ae\u2122\u2139])\p{Extended_Pictographic}(?!\ufe0e)|[\u2726\u2727]/u;

const STOP = new Set("a an the and or of to in on for with your you it is are be this that from by at as we our how what when who has have had them they their there not all one jan feb mar apr may jun jul aug sep oct nov dec monday tuesday wednesday thursday friday saturday sunday".split(" "));
const bag = (t) => new Set((t.toLowerCase().match(/[a-z]{3,}/g) || []).filter((w) => !STOP.has(w)).map((w) => w.replace(/(?:ing|ed|es|s)$/, "")));
const shared = (a, b) => { const A = bag(a), B = bag(b), hit = [...A].filter((w) => B.has(w)); return { n: hit.length, share: A.size ? hit.length / A.size : 0, hit }; };
const wc = (t) => (t.match(/[\p{L}\p{N}][\p{L}\p{N}'\u2019.-]*/gu) || []).length;

// ---------- color ----------
/**
 * The copy rules that one line can break on its own, for lines written before any screen exists
 * (the voice lines of direction.json). Returns [{ id, what }].
 */
export function lineTells(text) {
  const t = String(text).trim(), out = [];
  const hit = (id, re) => { if (re.test(t)) out.push({ id, what: RULES[id][2] }); re.lastIndex = 0; };
  hit("W13", PAT.reveal); hit("W14", PAT.cta); hit("W15", PAT.arrow); hit("W16", PAT.smallPrint);
  hit("W17", PAT.empty); hit("W18", PAT.vagueError); hit("W28", PAT.quip); hit("W32", PAT.range); hit("W33", PAT.ing);
  if (PAT.selfTalk.test(t)) out.push({ id: "W20", what: RULES.W20[2] });
  if (/\u2014/.test(t)) out.push({ id: "W05", what: RULES.W05[2] });
  return out;
}

export function color([r, g, b]) {
  const R = r / 255, G = g / 255, B = b / 255, M = Math.max(R, G, B), m = Math.min(R, G, B), l = (M + m) / 2, d = M - m;
  let H = 0;
  if (d) H = 60 * (M === R ? ((G - B) / d + 6) % 6 : M === G ? (B - R) / d + 2 : (R - G) / d + 4);
  const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), x = lin(R), y = lin(G), z = lin(B);
  const a1 = Math.cbrt(0.4122214708 * x + 0.5363325363 * y + 0.0514459929 * z), a2 = Math.cbrt(0.2119034982 * x + 0.6806995451 * y + 0.1073969566 * z), a3 = Math.cbrt(0.0883024619 * x + 0.2817188376 * y + 0.6299787005 * z);
  const A = 1.9779984951 * a1 - 2.428592205 * a2 + 0.4505937099 * a3, Q = 0.0259040371 * a1 + 0.7827717662 * a2 - 0.808675766 * a3;
  return { hslH: H, s: d ? (100 * d) / (1 - Math.abs(2 * l - 1)) : 0, l: l * 100, L: 100 * (0.2104542553 * a1 + 0.793617785 * a2 - 0.0040720468 * a3), C: Math.hypot(A, Q), h: ((Math.atan2(Q, A) * 180) / Math.PI + 360) % 360 };
}
export const BAND = {
  // Cream proper, plus the green-grey papers (#EEF2EA) that play the same part. Cool pales are not paper.
  // plain white (L 98.5 or more with no tint: the "white" band of sameness.mjs) is not a paper ground
  paper: ({ L, C, h }) => L >= 90 && L < 99.5 && !(L >= 98.5 && C < 0.003) && ((C >= 0.004 && C <= 0.05 && h >= 50 && h <= 150) || (L >= 94 && C < 0.004)),
  nearBlack: ({ L, C }) => L <= 23 && C <= 0.02,
  terracotta: ({ L, C, h }) => L >= 50 && L <= 72 && C >= 0.1 && h >= 15 && h <= 55,
  vermilion: ({ L, C, h }) => L >= 55 && L <= 72 && C >= 0.18 && h >= 15 && h <= 45,
  acid: ({ L, C, h }) => L >= 78 && C >= 0.16 && h >= 105 && h <= 150,
  green: ({ L, C, h }) => L >= 28 && L <= 80 && C >= 0.04 && h >= 140 && h <= 180,
  emerald: ({ L, C, h }) => L >= 48 && L <= 80 && C >= 0.1 && h >= 145 && h <= 175,
  violet: ({ L, C, h }) => L >= 40 && L <= 75 && C >= 0.12 && h >= 270 && h <= 315,
  slate: ({ L, C, h }) => L <= 32 && C > 0.02 && h >= 240 && h <= 285,
  espresso: ({ L, C, h }) => L <= 30 && C > 0.012 && h >= 30 && h <= 90,
  orange: ({ L, C, h }) => L >= 60 && L <= 80 && C >= 0.13 && h >= 40 && h <= 75,
  blue: ({ L, C, h }) => L >= 40 && L <= 72 && C >= 0.12 && h >= 245 && h < 270,
  vivid: ({ C }) => C >= 0.1,
};
const hex = (c) => "#" + c.slice(0, 3).map((n) => Math.round(n).toString(16).padStart(2, "0")).join("");
const clusters = (hues) => { // hue families, 40 degrees wide
  const out = [];
  for (const h of hues) if (!out.some((o) => Math.min(Math.abs(o - h), 360 - Math.abs(o - h)) <= 40)) out.push(h);
  return out;
};

// ---------- source ----------
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, " ");
export function cssRules(css) {
  const out = [], stack = [];
  let buf = "";
  for (const ch of strip(css)) {
    if (ch === "{") {
      const cut = buf.lastIndexOf(";");
      if (cut >= 0 && stack.length) stack[stack.length - 1].body += buf.slice(0, cut + 1);
      stack.push({ sel: buf.slice(cut + 1).trim(), body: "" }); buf = "";
    } else if (ch === "}") {
      const top = stack.pop(); if (!top) { buf = ""; continue; }
      top.body += buf; buf = "";
      const at = [...stack.map((s) => s.sel), top.sel].filter((s) => s.startsWith("@"));
      if (top.body.trim() && !top.sel.startsWith("@media")) out.push({ sel: top.sel, at: at.join(" "), body: top.body.trim() });
    } else buf += ch;
  }
  return out;
}
const walk = (dir, out = []) => {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name.startsWith(".")) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
};
// String literals a person could read: three or more words, not code. Template holes become "0".
export function strings(code) {
  const out = [];
  const rx = /\/\*[\s\S]*?\*\/|(?<![:"'`\\])\/\/[^\n]*|"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`/g;
  for (const m of code.matchAll(rx)) {
    const raw = m[1] ?? m[2] ?? m[3];
    if (!raw) continue;
    const line = code.slice(0, m.index).split("\n").length;
    for (const part of raw.replace(/\$\{[^}]*\}/g, "0").replace(/\\n/g, " ").replace(/\\(["'`])/g, "$1").split(/<[^>]*>/)) {
      const t = part.replace(/\s+/g, " ").trim();
      if (wc(t) >= 3 && /^[\p{L}\p{N}"'\u2018\u201c]/u.test(t) && !/[{};=<>]|\w\(|^\w+[-_]\w+\s\w+[-_]/.test(t) && /[a-z]{2}\s/.test(t)) out.push({ t, line });
    }
  }
  return out;
}
export function readSource(appDir) {
  const read = (p) => fs.readFileSync(p, "utf8");
  const files = walk(path.join(appDir, "src")).filter((f) => /\.(css|[jt]sx?|mjs|html|svelte|vue)$/.test(f) && !/\.(test|spec|d)\./.test(f));
  const rel = (f) => path.relative(appDir, f);
  const htmlPath = path.join(appDir, "index.html");
  const html = fs.existsSync(htmlPath) ? read(htmlPath) : "";
  const css = [], code = [];
  for (const f of files) (f.endsWith(".css") ? css : code).push({ file: rel(f), s: read(f) });
  for (const m of html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)) css.push({ file: "index.html", s: m[1] });
  const dist = walk(path.join(appDir, "dist")).filter((f) => /\.html$/.test(f)).map((f) => ({ file: rel(f), s: read(f) }));
  const rules = css.flatMap((c) => cssRules(c.s).map((r) => ({ ...r, file: c.file })));
  return { html, css, code, dist, rules, present: files.length > 0 || !!html };
}
const stackKinds = (src) => { // first family -> serif | sans | mono, from the generic at the end of each stack
  const kinds = {};
  for (const m of src.css.map((c) => c.s).join("\n").matchAll(/(?:font-family|--[\w-]+|font)\s*:\s*([^;{}]*(?<![\w-])(sans-serif|serif|monospace)\s*(?=[;}!]))/g)) {
    const first = /["']([^"']+)["']/.exec(m[1])?.[1];
    if (first) kinds[norm(first)] = m[2] === "sans-serif" ? "sans" : m[2] === "monospace" ? "mono" : "serif";
  }
  return kinds;
};
const norm = (f) => (f || "").toLowerCase().replace(/ (?:variable|vf)$/, "").trim();

// ---------- screen rules ----------
export function groundOf(d) {
  const { vw, vh } = d.page, area = vw * vh;
  const big = d.boxes.filter((b) => b.fill && b.fill[3] >= 0.9 && b.w >= vw * 0.95 && b.pos !== "fixed" && b.w * Math.max(0, Math.min(b.y + b.h, vh) - Math.max(b.y, 0)) >= area * 0.6);
  big.sort((a, b) => b.w * b.h - a.w * a.h);
  return big.length ? { c: big[0].fill.slice(0, 3), el: name(big[0]) } : { c: d.page.ground, el: "page ground" };
}
const name = (b) => b.tag + (b.cls?.length ? "." + b.cls.slice(0, 2).join(".") : "");
const inside = (a, b, pad = 1) => a !== b && a.x >= b.x - pad && a.y >= b.y - pad && a.x + a.w <= b.x + b.w + pad && a.y + (a.h ?? a.hgt) <= b.y + (b.h ?? b.hgt) + pad;
const hiddenText = (b) => (b.cls || []).some((c) => /^(?:sr|vh|skip)$|sr-only|visually-hidden|skip-link/.test(c));
const clsWords = (o) => (o.cls || []).flatMap((c) => c.toLowerCase().split(/[-_]+/));

function screenRules(d, ctx) {
  const out = [];
  const { vw, vh } = d.page, phone = d.size !== "desktop";
  const add = (id, at, measured, text) => out.push({ id, y: at?.y ?? 0, el: at ? (at.el ?? name(at)) : "page", text: (text ?? at?.t ?? "").slice(0, 70), measured });
  const blocks = d.blocks, own = blocks.filter((b) => !b.data && !b.svg && !hiddenText(b));
  const fold = (b) => b.y < vh;
  // A desktop that is the phone column with the other half empty. Four screens of the flagship
  // passed every check this way and the design critic scored layout 3 (22 Dec 2026). The top bar
  // is left out, and so is a screen with a sheet open over it.
  if (!phone && vw >= 1100) {
    const parts = [...d.blocks, ...d.boxes, ...d.controls].filter((i) => i.y < vh && i.w > 0 && i.w < vw * 0.95 && !/^(header|nav|footer)$/.test(i.land || ""));
    if (parts.length && !parts.some((i) => i.land === "dialog")) {
      const span = (Math.max(...parts.map((i) => i.x + i.w)) - Math.min(...parts.map((i) => i.x))) / vw;
      if (span < 0.6) add("L18", null, `content spans ${Math.round(span * 100)}% of ${vw}px`, d.state);
    }
  }
  // A phone screen with nothing in its middle: content, a hole of a third of the screen, then the
  // buttons. Three critics in a row found one on a different screen (a 330 px gap under a small
  // picture, 400 px between a field and its buttons; 22 Dec 2026). Only what a person sees counts:
  // words, controls, pictures, and drawn boxes that hold none of those.
  if (phone) {
    const leaves = [...d.blocks.filter((b) => !hiddenText(b)).map((b) => ({ ...b, h: b.hgt })), ...d.controls, ...d.media];
    const drawn = d.boxes.filter((b) => (b.fill || b.bw || b.img) && !leaves.some((l) => inside(l, b, 2)));
    const spans = [...leaves, ...drawn].filter((i) => i.h > 0 && i.w > 0 && i.y < vh && i.y + i.h > 0).map((i) => [Math.max(0, i.y), Math.min(vh, i.y + i.h)]).sort((a, b) => a[0] - b[0]);
    let end = spans[0]?.[1] ?? 0, worst = 0, at = 0;
    for (const [a, b] of spans) { if (a - end > worst) { worst = a - end; at = end; } end = Math.max(end, b); }
    if (worst > vh * 0.3) add("L19", { y: at, el: "page" }, `${Math.round(worst)}px of nothing from ${Math.round(at)}px down, ${Math.round((worst / vh) * 100)}% of the screen`, d.state);
  }
  // A disabled button drawn exactly like the secondary buttons beside it, and a label with 5 px
  // to its button's edge: the fourth critic's reasons for finish 3 (22 Dec 2026).
  const near = (a, b) => a && b && a.length >= 3 && b.length >= 3 && Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 40 && Math.abs((a[3] ?? 1) - (b[3] ?? 1)) < 0.2;
  const twin = (d.off ?? []).filter((o) => o.t && (o.op ?? 1) > 0.85).find((o) => d.controls.some((c) => /^(button|a)$/.test(c.tag) === /^(button|a)$/.test(o.tag) && c.c && near(c.c, o.c) && near(c.fill, o.fill) && c.bs === o.bs && (c.td ?? "none") === (o.td ?? "none")));
  if (twin) add("K20", twin, `"${twin.t}" is off and drawn like a control that is on`, twin.t);
  const tight = d.blocks.filter((b) => b.act && !b.svg && b.n >= 2 && b.lines === 1).map((b) => {
    // Same layer only: a link of the page behind an open sheet is not the label of the sheet's button drawn over it.
    const c = [...d.controls, ...(d.off ?? [])].find((k) => /^(button|a)$/.test(k.tag) && k.bs && k.bs !== "none" && (k.land === "dialog") === (b.land === "dialog") && inside({ ...b, h: b.hgt }, k, 1));
    return c ? { b, room: Math.min(b.x - c.x, c.x + c.w - (b.x + b.w)) } : null;
  }).filter((x) => x && x.room < 8).sort((a, b) => a.room - b.room);
  if (tight.length) add("K21", tight[0].b, `${Math.round(tight[0].room * 10) / 10}px from the label to the button's edge${tight.length > 1 ? `, and ${tight.length - 1} more` : ""}`);
  const native = d.controls.filter((c) => c.tag === "input" && /^(date|time|datetime-local|month|week)$/.test(c.type || ""));
  if (native.length) add("K19", native[0], `${native.length} field${native.length > 1 ? "s" : ""} of type ${[...new Set(native.map((c) => c.type))].join(", ")}`, d.state);
  const heads = own.filter((b) => b.h >= 1 && b.h <= 3);
  const top = [...own].filter((b) => fold(b) && b.land !== "header" && b.land !== "nav");
  const h1 = heads.find((b) => b.h === 1) ?? [...top].sort((a, b) => b.fs - a.fs)[0];
  const kind = (f) => (MONO.test(f) ? "mono" : /\bslab\b|rockwell|rokkitt|arvo|bitter/i.test(f) ? "slab" : FONTS.serif.includes(norm(f)) || FONTS.otherSerif.includes(norm(f)) ? "serif" : ctx.kinds[norm(f)] ?? "sans");
  const isMono = (f) => MONO.test(f) || ctx.kinds[norm(f)] === "mono";
  const heavy = (b) => b && (FONTS.heavy.includes(norm(b.ff)) || b.fw >= 700);
  const cards = d.boxes.filter((b) => !b.act && !/^(input|select|textarea|button|img|svg|html|dialog)$/.test(b.tag) && (b.fill || b.sh || b.sides?.length === 4) && (b.r > 0 || b.sides?.length === 4 || b.sh) && b.w >= 100 && b.h >= 60 && b.w < vw * 0.99 && !b.pos);

  // ---- ground and accents ----
  const g = groundOf(d), gc = color(g.c), paper = BAND.paper(gc), dark = BAND.nearBlack(gc) && !ctx.lightTwin(d);
  const at = { y: 0, el: g.el };
  const vivid = [];
  for (const b of d.boxes) if (b.fill && b.fill[3] > 0.5 && !(b.w > vw * 0.95 && b.h > vh * 0.5)) { const c = color(b.fill); if (BAND.vivid(c)) vivid.push({ c, b, rgb: b.fill }); }
  for (const b of blocks) { const c = color(b.c); if (BAND.vivid(c)) vivid.push({ c, b, rgb: b.c }); }
  const hues = clusters(vivid.map((v) => v.c.h));
  const buttons = d.boxes.filter((b) => b.act && b.fill && b.fill[3] > 0.5 && b.w >= 60 && b.h >= 28);
  const main = [...buttons].filter(fold).sort((a, b) => b.w * b.h - a.w * a.h)[0];
  const bright = buttons.find((b) => fold(b) && (BAND.vivid(color(b.fill)) || (dark && color(b.fill).L > 85)));
  const serifHead = h1 && kind(h1.ff) === "serif";
  const words = (list) => list.reduce((n, b) => n + b.t.replace(/\s/g, "").length, 0);
  const hashy = /0x[0-9a-f]{4}|^[1-9A-HJ-NP-Za-km-z]{16,}|[a-z0-9]{4,}(?:\u2026|\.\.\.)[a-z0-9]{4,}/i;
  const mono = blocks.filter((b) => isMono(b.ff) && !/^(code|pre|kbd|samp)$/.test(b.tag) && !hashy.test(b.t));
  if (paper) {
    const terra = vivid.find((v) => BAND.terracotta(v.c) && v.b.act);
    if (serifHead || terra) add("S01", at, `ground ${hex(g.c)}` + (serifHead ? `, headline ${h1.ff}` : "") + (terra ? `, accent ${hex(terra.rgb)}` : ""));
    if (serifHead && main && BAND.green(color(main.fill))) add("S02", at, `ground ${hex(g.c)}, button ${hex(main.fill)}, headline ${h1.ff}`);
    if (hues.length === 1) add("S28", at, `ground ${hex(g.c)}, one accent hue at ${Math.round(hues[0])} degrees`);
  }
  if (dark) {
    const v = vivid[0];
    if (hues.length === 1 && (BAND.acid(v.c) || BAND.vermilion(v.c))) add("S03", at, `ground ${hex(g.c)}, only accent ${hex(v.rgb)}`);
    if (h1 && heavy(h1) && h1.fs >= 40 && bright) add("S04", h1, `ground ${hex(g.c)}, ${h1.ff} at ${h1.fs}px, button ${hex(bright.fill)}`);
  }
  if (BAND.slate(gc) && !ctx.lightTwin(d)) add("S17", at, `ground ${hex(g.c)}`);
  else if (BAND.espresso(gc) && !BAND.nearBlack(gc) && !ctx.lightTwin(d) && vivid.some((v) => BAND.orange(v.c))) add("S17", at, `ground ${hex(g.c)} with an orange accent`);
  if (main && BAND.violet(color(main.fill))) add("C02", main, `button fill ${hex(main.fill)}`);
  if (main && BAND.emerald(color(main.fill))) add("S16", main, `button fill ${hex(main.fill)}`);
  if (main && gc.C < 0.02 && hues.length === 1 && BAND.blue(color(main.fill)) && !d.media.some((m) => m.kind === "img" || m.kind === "bg" || m.kind === "canvas")) add("C06", main, `only hue on the page is ${hex(main.fill)}`);

  // ---- retired looks ----
  const present = new Set([...d.boxes, ...blocks].flatMap((b) => b.cls || []));
  const onScreen = (r) => r.sel.split(",").map((s) => s.trim().split(/[\s>+~]+/).pop()).some((s) => /^(?:html|body|:root)?(?:::?(?:before|after))?$/.test(s) || (/\.([\w-]+)/.test(s) && [...s.matchAll(/\.([\w-]+)/g)].every((m) => present.has(m[1]))));
  const boxOf = (r) => d.boxes.find((b) => (b.cls || []).some((c) => new RegExp("\\." + c + "(?![\\w-])").test(r.sel)));
  const grid = ctx.gridRules.find((r) => { const b = boxOf(r); return onScreen(r) && (!b || (b.w > vw * 0.6 && b.h > 160)); });
  const tilt = d.boxes.find((b) => b.rot && Math.abs(b.rot) >= 1 && Math.abs(b.rot) <= 20 && (b.sides || b.fill || b.sh)) ?? blocks.find((b) => b.rot && Math.abs(b.rot) >= 1 && Math.abs(b.rot) <= 20);
  const dashed = d.boxes.find((b) => /dashed|dotted/.test(b.bs || "") && !clsWords(b).some((w) => /^(drop|dropzone|upload)$/.test(w)));
  const costume = d.boxes.find((b) => b.tag !== "code" && b.w >= 40 && (b.fill || b.sh || b.rot || b.sides?.length === 4) && (clsWords(b).some((w) => PAPER.has(w)) || (b.cls || []).some((c) => PAPER.has(c.replace(/-/g, "").toLowerCase()))));
  const meta = own.find((b) => b.t.length < 80 && (PAT.docMeta.test(b.t) || PAT.docSerial.test(b.t)));
  if (paper) {
    const parts = [serifHead && `serif headline (${h1.ff})`, mono.length && `mono or typewriter text ("${mono[0].t.slice(0, 24)}")`, tilt && `tilted ${name(tilt)} at ${tilt.rot} degrees`, dashed && `dashed border on ${name(dashed)}`, costume && `paper costume (${name(costume)})`, meta && `print metadata ("${meta.t.slice(0, 24)}")`, grid && `graph-paper background (${grid.sel.slice(0, 24)})`].filter(Boolean);
    if (parts.length >= 2) add("R1", at, `ground ${hex(g.c)} + ${parts.join(" + ")}`);
  }
  const photo = d.media.find((m) => (m.kind === "img" || m.kind === "bg" || m.kind === "video") && m.w >= vw * 0.9 && m.h >= 160 && m.y < 160);
  if (dark && h1 && heavy(h1) && h1.fs >= 28 && bright && (photo || h1.fs >= 40)) add("R2", at, `ground ${hex(g.c)} + ${h1.ff} at ${h1.fs}px + ` + (photo ? "photo header + " : "") + `one bright button (${hex(bright.fill)})`);

  // ---- costumes ----
  if (costume) add("S07", costume, `class ${(costume.cls || []).join(" ")}`);
  if (meta) add("S06", meta, "print-style numbering");
  for (const b of d.boxes) if (b.rot && Math.abs(b.rot) >= 2 && Math.abs(b.rot) <= 20 && (b.sides || b.fill) && b.w < 220) {
    const t = blocks.filter((x) => inside(x, b, 12)).map((x) => x.t).join(" ");
    if (t && wc(t) <= 5) { add("S08", b, `rotated ${b.rot} degrees`, t); break; }
  }
  // The dump keeps only the widest border of a box, so thick borders count only beside a hard shadow.
  const hard = d.boxes.filter((b) => !hiddenText(b) && /(?:^|\) )-?[3-9]px -?[3-9]px 0px/.test(b.sh || "")), thick = d.boxes.filter((b) => !hiddenText(b) && b.bw >= 2 && b.bw < 12 && b.sides?.length === 4 && b.bc && color(b.bc).L < 30 && b.w >= 60);
  if (hard.length >= 3 || (hard.length >= 1 && thick.length >= 2)) add("S10", hard[0] ?? thick[0], `${hard.length} hard shadows, ${thick.length} thick dark borders`);
  const hair = d.boxes.filter((b) => b.sides && b.sides.length <= 2 && b.bw <= 1 && b.w > vw * 0.4 && !b.r).length;
  if (hair > 7 && serifHead && !d.boxes.some((b) => b.r > 0)) add("S05", h1, `${hair} hairlines, no rounded corner, serif headline`);
  const hand = blocks.find((b) => FONTS.hand.includes(norm(b.ff)) && !ctx.contractFonts.has(norm(b.ff)));
  if (hand) add("S21", hand, `set in ${hand.ff}`);
  const prop = own.find((b) => PAT.boxDrawing.test(b.t)) ?? d.boxes.find((b) => clsWords(b).some((w) => PROPS.has(w)));
  if (prop) add("S23", prop, "decorative drafting mark");
  const live = own.find((b) => PAT.liveClock.test(b.t) && !b.act);
  if (live) add("S26", live, "status chip");
  const deco = own.find((b) => !/^(code|pre|kbd|samp)$/.test(b.tag) && PAT.codeDecor.test(b.t));
  if (deco) add("S12", deco, "code syntax in running text");

  // ---- mono ----
  const mshare = words(mono) / Math.max(1, words(blocks)), mcontrol = mono.find((b) => b.act || b.h || /^(p|label|legend|th|h\d)$/.test(b.tag));
  if (mono.length && (mshare > 0.05 || mcontrol)) add("S11", mcontrol ?? mono[0], `${mono[0].ff}, ${Math.round(mshare * 100)}% of visible characters`);
  if (serifHead && mono.length) add("S29", mono[0], `headline ${h1.ff}, garnish ${mono[0].ff}`);

  // ---- type ----
  const body = [...own].filter((b) => !b.h && b.n >= 30).sort((a, b) => b.n - a.n)[0];
  if (h1) {
    const f = norm(h1.ff), sizes = new Set(own.map((b) => Math.round(b.fs)));
    const fams = new Set(blocks.map((b) => norm(b.ff)));
    if (fams.size === 1 && FONTS.first.includes(f) && (sizes.size < 4 || (h1.fs >= 28 && h1.ls >= 0))) add("T01", h1, `${h1.ff} only, ${sizes.size} sizes, headline tracking ${h1.ls}em`);
    const nameIn = [h1, body].find((b) => b && FONTS.sans.includes(norm(b.ff)) && !ctx.contractFonts.has(norm(b.ff)));
    if (nameIn) add("T02", nameIn, `set in ${nameIn.ff}`);
    if (FONTS.serif.includes(f) && !ctx.contractFonts.has(f)) add("T03", h1, `headline in ${h1.ff}`);
    if (serifHead && body && kind(body.ff) === "sans" && !isMono(body.ff)) add("T04", h1, `${h1.ff} over ${body.ff}`);
    if (h1.fst === "italic" && serifHead && h1.fs >= 40) add("T06", h1, `italic at ${h1.fs}px`);
    if (phone && h1.fs >= 28 && (h1.lines > 3 || h1.hgt > vh * 0.35)) add("T07", h1, `${h1.lines} lines at ${h1.fs}px, ${Math.round((h1.hgt / vh) * 100)}% of the screen height`);
  }
  for (const b of heads) {
    const odd = (b.runs || []).filter((r) => (r.fst || r.c || r.fw || r.ff || r.td) && r.t && !/^[\d\s.,$\u20ac\u00a3%:/-]+$/.test(r.t));
    const len = odd.reduce((n, r) => n + r.t.length, 0);
    if (odd.length && len < b.n - 2) add("T05", b, `"${odd[0].t.slice(0, 30)}" differs by ${Object.keys(odd[0]).filter((k) => !["t", "tag", "fs"].includes(k)).map((k) => ({ fst: "italics", c: "color", fw: "weight", ff: "typeface", td: "underline", clip: "gradient" })[k]).join(" and ")}`);
    if ((b.runs || []).some((r) => r.tag === "mark")) add("S24", b, "highlight behind part of the heading");
  }
  const clip = blocks.find((b) => b.clip || b.runs?.some((r) => r.clip));
  if (clip) add("T08", clip, "background-clip: text");
  // Eyebrow: a short, much smaller line that sits straight above a heading and shares its left edge or center.
  for (const h of heads) {
    if (h.fs < 18) continue;
    const e = own.filter((b) => b !== h && !b.h && !b.act && b.y + b.hgt <= h.y + 2 && h.y - (b.y + b.hgt) <= 36 && (Math.abs(b.x - h.x) <= 6 || Math.abs(b.x + b.w / 2 - h.x - h.w / 2) <= 6) && !/^(time|label|dt|dd|li|td|th|legend)$/.test(b.tag) && b.land !== "nav" && (b.land === "dialog") === (h.land === "dialog")).sort((a, b) => b.y - a.y)[0]; // a sheet's heading is not labeled by a line of the page behind it
    if (!e || e.fs > h.fs * 0.62 || wc(e.t) > 9 || wc(e.t) < 1 || /[.?!]$/.test(e.t) || (e.land === "header" && !h.land)) continue;
    if (e.lines > 2 || /^[\d\s:.,/$\u20ac\u00a3]+$/.test(e.t)) continue;
    add("T09", { ...e, t: `${e.t} / ${h.t}` }, `${e.fs}px line above a ${h.fs}px heading`);
  }
  const caps = own.filter((b) => b.fs <= 15.5 && b.ls > 0.03 && (b.tt === "uppercase" || b.caps || (/[A-Z]{4,}/.test(b.t) && b.t === b.t.toUpperCase())) && /[a-z]{4,}/i.test(b.t));
  if (caps.length) add("T10", caps[0], `${caps.length} label${caps.length > 1 ? "s" : ""}, ${caps[0].fs}px, tracking ${caps[0].ls}em`);
  const vis = own.filter((b) => b.n > 1).map((b) => b.fs);
  // the largest thing may be a figure from the sample (marked data-content), so the top of the scale counts every block
  const topPx = Math.max(...vis, ...blocks.filter((b) => b.n > 1).map((b) => b.fs));
  if (phone && vis.length >= 6 && topPx / Math.min(...vis.filter((v) => v >= 11)) < 1.8 && d.page.scrollH > vh * 0.8 && !own.some((b) => b.land === "dialog")) add("T12", h1, `largest text ${topPx}px, smallest ${Math.min(...vis)}px`);
  const track = own.find((b) => b.ls < -0.055 || (b.fs < 20 && b.ls < -0.025) || (b.ls > 0.05 && !b.tt && b.n > 60 && /[a-z]{3}/.test(b.t)));
  if (track) add("T13", track, `tracking ${track.ls}em at ${track.fs}px`);
  const micro = own.filter((b) => b.fs < 11.9 && !/^(sup|sub)$/.test(b.tag) && /[a-z\d]/i.test(b.t));
  if (micro.length) add("T14", micro[0], `${micro.length} text block${micro.length > 1 ? "s" : ""} under 12px, smallest ${Math.min(...micro.map((b) => b.fs))}px`);
  const loaded = new Set(d.page.fonts.map((f) => norm(f.split("|")[0])));
  const ghost = [h1, body].find((b) => b && !loaded.has(norm(b.ff)) && !FONTS.system.includes(norm(b.ff)) && !/^(sf |\.)/i.test(b.ff));
  if (ghost) add("T15", ghost, `${ghost.ff} is not among the loaded fonts`);
  const numbered = blocks.filter((b) => /^(?:0?[1-9]|step\s0?\d|[\u2460-\u2468])\s*[.)]?$/i.test(b.t) && !b.act);
  for (const one of numbered.filter((b) => /(?:^|\D)0?1\W*$|\u2460/.test(b.t))) {
    const col = numbered.filter((b) => Math.abs(b.x - one.x) < 8 && b.y >= one.y);
    const seq = col.filter((b, i) => Number(b.t.replace(/\D/g, "") || i + 1) === i + 1);
    const lined = seq.filter((b) => own.some((t) => t !== b && wc(t.t) >= 4 && Math.abs(t.y + t.hgt / 2 - b.y - b.hgt / 2) < t.hgt / 2 + 14 && t.x > b.x));
    if (seq.length >= 3 && seq.length <= 5 && lined.length === seq.length) { add("T11", { ...one, t: own.find((t) => t !== one && wc(t.t) >= 4 && Math.abs(t.y - one.y) < 20)?.t ?? one.t }, `${seq.length} numbered lines of explanation`); break; }
  }

  // ---- layout ----
  if (d.isDefault && phone) {
    if (d.page.scrollH / vh > 5) add("L03", { y: vh, el: "page" }, `${(d.page.scrollH / vh).toFixed(1)} screens tall at ${vw}px`);
    const tools = d.controls.filter((c) => c.land !== "header" && c.land !== "nav" && c.land !== "footer");
    const works = tools.some((c) => /^(input|select|textarea|canvas)$/.test(c.tag) || /slider|spinbutton|tab|radio|checkbox/.test(c.role || "")) || tools.filter((c) => c.tag === "button").length >= 3;
    if (!works && h1 && fold(h1) && h1.fs >= 28 && tools.length < 6) add("S36", { y: 0, el: "first viewport" }, `${tools.length} link${tools.length === 1 ? "" : "s"} or buttons, no field or tool`, tools.map((c) => c.t).join(" | "));
    const single = d.boxes.find((b) => !b.act && b.w >= vw * 0.6 && b.w <= vw * 0.95 && b.y > 0 && b.y < vh * 0.35 && Math.min(b.y + b.h, vh) - b.y > vh * 0.55 && (b.fill || b.sides?.length === 4) && (b.sh || b.sides?.length === 4 || b.r > 0) && b.tag !== "img");
    if (single) add("L06", single, `${single.w} by ${single.h}px card on a ${vw}px screen`);
  }
  if (phone) {
    const pair = d.boxes.filter((b) => b.act && fold(b) && b.h >= 36 && b.w >= 70 && b.land !== "header" && b.land !== "nav" && b.y > (h1?.y ?? 0));
    const solid = pair.find((b) => b.fill && b.fill[3] > 0.8 && color(b.fill) && Math.abs(color(b.fill).L - gc.L) > 25);
    const ghostBtn = solid && pair.find((b) => b !== solid && b.sides?.length === 4 && Math.abs(color((b.fill ?? g.c)).L - gc.L) < 12 && Math.abs(b.y - solid.y) < 90);
    if (d.isDefault && solid && ghostBtn) add("K13", solid, "one filled and one outlined button together", d.controls.filter((c) => Math.abs(c.y - solid.y) < 90).map((c) => c.t).join(" | "));
    const h = heads.find((b) => b.h === 1);
    if (h && d.isDefault && h.ta === "center" && fold(h)) {
      const p = top.find((b) => b.y > h.y && !b.act && b.ta === "center"), btn = pair.find((b) => Math.abs(b.x + b.w / 2 - vw / 2) < 10);
      if (p && btn) add("L01", h, "headline, text and button all centered");
    }
  }
  const sigs = d.sections.map((s) => s.sig).filter((s) => /\bh\b/.test(s) && s.split(" ").length >= 2);
  for (const s of new Set(sigs)) { const n = sigs.filter((x) => x === s).length; if (n >= 3) { const f = d.sections.find((x) => x.sig === s); add("L02", { ...f, y: f.y }, `${n} sections in the order "${s}"`); } }
  const htxt = heads.map((b) => ({ b, t: b.t.toLowerCase().replace(/[.?!:]+$/, "").trim() }));
  const stock = htxt.filter((x) => STOCK_HEADINGS.includes(x.t)), vague = stock.find((x) => x.t !== "how it works" && !/faq|frequently/.test(x.t));
  if (stock.length >= 3) add("L04", stock[0].b, `${stock.length} stock section headings`);
  if (vague) add("W35", vague.b, "heading fits any site");
  const how = htxt.find((x) => /^how (?:it|this|to|[\w ]+) works?$|^(?:in )?three steps$|^how to (?:use|play)/.test(x.t));
  if (how) add("L08", how.b, "explainer section");
  const faq = htxt.find((x) => /^(?:faq|frequently asked|questions(?: people ask| and answers)?$|common questions)/.test(x.t));
  if (faq) add("L13", faq.b, "question list section");
  const groups = new Map();
  for (const b of cards) { const k = `${b.tag}|${b.cls.filter((c) => !/^(is|on|b\d|active|current)/.test(c)).slice(0, 1).join()}`; (groups.get(k) ?? groups.set(k, []).get(k)).push(b); }
  for (const [, list] of groups) {
    const same = list.filter((b) => Math.abs(b.w - list[0].w) <= list[0].w * 0.05 && Math.abs(b.h - list[0].h) <= Math.max(6, list[0].h * 0.08));
    if (list[0].cls.length && same.length >= 3 && blocks.some((x) => inside(x, same[0]) && !x.data)) { add("L05", same[0], `${same.length} boxes of ${Math.round(same[0].w)} by ${Math.round(same[0].h)}px`, blocks.find((x) => inside(x, same[0]))?.t); break; }
  }
  if (phone) {
    const wide = cards.filter((b) => b.w >= vw * 0.6 && !cards.some((o) => o !== b && inside(b, o))).sort((a, b) => a.y - b.y);
    const run = wide.find((b) => wide.filter((o) => o.y >= b.y && o.y < b.y + vh).length > 3);
    if (run) add("L09", run, `${wide.filter((o) => o.y >= run.y && o.y < run.y + vh).length} boxes within one screen height`);
  }
  const nested = cards.find((b) => b.h >= 60 && b.w >= 140 && cards.some((o) => o !== b && o.w * o.h > b.w * b.h * 1.15 && inside(b, o) && o.w < vw * 0.99) && blocks.filter((x) => inside(x, b)).length >= 2);
  if (nested) add("L11", nested, "card inside another card", blocks.find((x) => inside(x, nested))?.t);
  const stats = own.filter((b) => PAT.stat.test(b.t) && b.fs >= 20 && !b.act && b.land !== "nav");
  const statRow = stats.find((s) => stats.filter((o) => Math.abs(o.y - s.y) < 6 && o.fs === s.fs && own.some((l) => l !== o && !PAT.stat.test(l.t) && /[a-z]{4}/i.test(l.t) && wc(l.t) <= 4 && l.fs < o.fs * 0.75 && Math.abs(l.x - o.x) < 30 && Math.abs(l.y - o.y) < o.fs * 2.2)).length >= 3);
  if (statRow) add("L07", statRow, "three or more numbers with small labels in a row");
  const acts = blocks.filter((b) => b.act && wc(b.t) >= 2 && b.land !== "dialog");
  if (d.isDefault && phone && d.page.scrollH > vh * 2 && acts.length > 2) {
    const first = acts.find((a) => fold(a) && d.boxes.some((b) => b.act && b.fill && inside(a, b, 4)));
    const last = first && [...acts].reverse().find((a) => a.y > d.page.scrollH - vh * 1.2 && a.y > vh && a.t.toLowerCase() === first.t.toLowerCase());
    if (last) add("L14", last, `"${first.t}" is also the first button`);
  }
  const hint = own.find((b) => fold(b) && PAT.scroll.test(b.t) && b.n < 40);
  if (hint) add("L17", hint, "scroll hint in the first viewport");

  // ---- components ----
  const ghosts = cards.filter((b) => b.sides?.length === 4 && b.bw <= 1.5 && (b.sh || "").split(/,(?![^(]*\))/).some((s) => (Number(/(?:-?[\d.]+px ){2}([\d.]+)px/.exec(s)?.[1]) || 0) >= 16));
  if (ghosts.length >= 1 && (ghosts.length >= 2 || ghosts[0].w > vw * 0.6)) add("K02", ghosts[0], `${ghosts.length} box${ghosts.length > 1 ? "es" : ""} with a ${ghosts[0].bw}px border and a wide shadow`);
  const stripe = d.boxes.find((b) => /^[lr]$/.test(b.sides || "") && b.bw >= 2 && b.bw <= 12 && b.h >= 28 && b.w >= 80 && b.bc && color(b.bc).C >= 0.05 && !b.act && new Set(d.boxes.filter((o) => o.cls?.[0] === b.cls?.[0]).map((o) => o.sides)).size < 3); // three edge patterns under one class is a drawn grid
  const striped = !stripe && ctx.sideRules.map((r) => ({ r, b: onScreen(r) && boxOf(r) })).find((x) => x.b && x.b.w >= 80 && x.b.h >= 28);
  if (striped) add("K03", striped.b, (/border-(?:left|inline-start)[^;]*/.exec(striped.r.body) || ["one thick side"])[0], blocks.find((x) => inside(x, striped.b))?.t);
  if (stripe) add("K03", stripe, `${stripe.bw}px ${hex(stripe.bc)} on one side`, blocks.find((x) => inside(x, stripe))?.t);
  const tile = d.boxes.find((b) => b.w >= 32 && b.w <= 72 && Math.abs(b.w - b.h) <= 4 && b.r >= 6 && b.fill && !b.act && b.land !== "header" && d.media.some((m) => m.kind === "svg" && inside(m, b, 2)) && heads.some((h) => h.y >= b.y + b.h - 2 && h.y - b.y - b.h < 40 && Math.abs(h.x - b.x) < 30));
  if (tile) add("K04", tile, `${tile.w}px icon tile over a heading`);
  const emo = own.find((b) => (b.h || b.act || b.tag === "li") && EMOJI.test(b.t));
  if (emo) add("K05", emo, `"${emo.t.match(EMOJI)[0]}" used as an icon`);
  const pill = h1 && d.boxes.find((b) => b.pill && !b.act && b.w < vw * 0.8 && b.h <= 40 && b.land !== "header" && b.y + b.h <= h1.y + 2 && h1.y - b.y - b.h < 80 && !d.boxes.some((x) => x.act && inside(x, b, 2)) && blocks.some((x) => inside(x, b, 2) && !x.act && wc(x.t) <= 6 && /[a-z]{2}/i.test(x.t)));
  if (pill) add("K06", pill, "pill above the headline", blocks.find((x) => inside(x, pill, 2))?.t);
  const btns = d.boxes.filter((b) => b.act && b.h >= 32 && b.w >= 60 && (b.fill || b.sides)), pills = btns.filter((b) => b.pill);
  if (!ctx.contract?.radius && btns.length >= 3 && pills.length === btns.length) add("K08", btns[0], `all ${btns.length} buttons are full pills`);
  const chips = d.boxes.filter((b) => !b.act && b.h <= 34 && b.h >= 16 && b.w <= 180 && b.w > b.h * 1.2 && b.r >= b.h * 0.25 && (b.fill || b.sides?.length === 4) && blocks.some((x) => inside(x, b, 2) && !x.act && wc(x.t) <= 3 && x.fs <= 15 && /[a-z]{2}/i.test(x.t)));
  const dense = chips.find((c) => chips.filter((o) => o.y >= c.y && o.y < c.y + vh).length > 5);
  if (dense) add("K09", dense, `${chips.filter((o) => o.y >= dense.y && o.y < dense.y + vh).length} chips within one screen height`, blocks.find((x) => inside(x, dense, 2))?.t);
  const grad = d.boxes.find((b) => b.act && b.img === "gradient" && b.w >= 60 && b.h >= 28 && b.tag !== "select" && (b.fill || b.sides || b.r > 0));
  if (grad) add("C11", grad, "gradient on a control");
  const glass = d.boxes.find((b) => b.blur && !b.pos && b.land !== "header" && b.land !== "nav" && b.w > 60);
  if (glass) add("C04", glass, `backdrop-filter ${glass.blur}`);
  const glow = d.boxes.find((b) => (b.sh || "").split(/,(?![^(]*\))/).some((s) => { const m = /rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\) 0px 0px ([\d.]+)px/.exec(s); return m && Number(m[5]) >= 8 && (m[4] === undefined || Number(m[4]) >= 0.15) && color([+m[1], +m[2], +m[3]]).C >= 0.08; }));
  if (glow) add("C05", glow, glow.sh.slice(0, 50));

  // ---- imagery ----
  const mock = d.boxes.find((b) => (b.cls || []).some((c) => MOCK.test(c)) && b.h > 200 && b.w > 150 && b.w < vw * 0.98 && b.r >= 12 && blocks.filter((x) => inside(x, b, 4)).length >= 8);
  if (mock) add("I01", mock, `${blocks.filter((x) => inside(x, mock, 4)).length} text blocks inside a drawn device`);
  const scrim = d.media.find((m) => /img|bg|video/.test(m.kind) && m.w >= vw * 0.9 && m.h >= 200 && blocks.some((b) => b.fs >= 24 && inside(b, m, 4)) && (ctx.scrimRules.some(onScreen) || d.boxes.some((b) => b.img === "gradient" && b.w >= vw * 0.9 && b.y < m.y + m.h && b.y + b.h > m.y)));
  if (scrim) add("I05", { ...scrim, el: scrim.kind + (scrim.src ? " " + scrim.src : "") }, `${Math.round(scrim.w)} by ${Math.round(scrim.h)}px image under a gradient and large text`);
  const marks = new Map();
  for (const b of d.boxes) if (!b.act && b.w <= 40 && b.h <= 40 && Math.abs(b.w - b.h) < 3 && !blocks.some((x) => inside(x, b, 2))) { const k = name(b) + b.fill; marks.set(k, [...(marks.get(k) ?? []), b]); }
  for (const list of marks.values()) if (list.length >= 24) { add("I06", list[0], `${list.length} identical marks`); break; }

  // ---- background textures declared in CSS and present on this screen ----
  if (grid) add("S09", { y: boxOf(grid)?.y ?? 0, el: grid.sel.slice(0, 50) }, "1px lines or dots repeated as a background");
  for (const r of ctx.stripeRules) { const b = boxOf(r); if (onScreen(r) && b && b.w * b.h > 6000) { add("I08", { y: b.y, el: r.sel.slice(0, 50) }, "repeating gradient stripes"); break; } }

  // ---- copy ----
  copyRules(own, d, add, heads);
  return out;
}

// Patterns and vocabulary. Lengths belong to copy.mjs.
function copyRules(own, d, add, heads) {
  const first = (id, test, why, list = own) => { const b = list.find((x) => test(x.t, x)); if (b) add(id, b, typeof why === "function" ? why(b) : why); return b; };
  const prose = own.filter((b) => !b.act && !b.h), acts = own.filter((b) => b.act && b.act !== "label" && b.act !== "radio");
  const fieldTag = /^(label|legend|dt|th|summary)$/;
  first("W01", (t) => PAT.twoBeat.test(t) || PAT.fragmentTriple.test(t), "two short sentences in one heading", heads.filter((h) => h.h <= 2));
  first("W08", (t, b) => /[^.]\.$/.test(t) && wc(t) >= 3 && !PAT.twoBeat.test(t), "heading ends in a period", heads);
  const neg = own.filter((b) => PAT.negation.test(b.t)), wo = own.filter((b) => PAT.without.test(b.t) || PAT.noRun.test(b.t));
  if (neg.length + wo.length >= 2 || [...neg, ...wo].some((b) => b.h)) { const f = [...neg, ...wo].find((b) => b.h) ?? neg[0] ?? wo[0]; add(neg.includes(f) ? "W02" : "W03", f, `${neg.length + wo.length} contrast construction${neg.length + wo.length > 1 ? "s" : ""} on this screen`); }
  first("W04", (t) => PAT.tricolon.test(t), "three-part list in a heading", heads.filter((h) => h.h <= 2));
  first("W05", (t) => /\u2014|\w\s[\u2013-]\s\w/.test(t) && !/\d\s[\u2013-]\s\d/.test(t), "dash used as punctuation");
  first("W06", (t) => (HYPE_RX.lastIndex = 0, HYPE_RX.test(t)), (b) => `"${b.t.match(HYPE_RX)[0]}"`);
  const calm = new Map(); for (const b of own) for (const w of b.t.match(CALM_RX) || []) if (!calm.has(w.toLowerCase())) calm.set(w.toLowerCase(), b);
  const inHead = [...calm].find(([, b]) => b.h), candour = own.find((b) => PAT.candour.test(b.t));
  if (calm.size >= 2 || inHead || candour) add("W09", inHead?.[1] ?? candour ?? [...calm.values()][0], [...calm.keys()].slice(0, 4).join(", ") || "candor phrase");
  first("W13", (t) => PAT.reveal.test(t), "setup before the statement");
  const colon = own.filter((b) => !fieldTag.test(b.tag) && !b.act && PAT.colon.test(b.t));
  if (colon.length > 1 || colon.some((b) => b.h)) add("W23", colon.find((b) => b.h) ?? colon[0], `${colon.length} on this screen`);
  first("W24", (t) => PAT.aside.test(t.replace(/\(\d+ (?:of|to) \d+\)/g, "")), "three or more words in brackets", own.filter((b) => b.h || b.act || fieldTag.test(b.tag)));
  const hedges = own.map((b) => ({ b, n: (b.t.match(PAT.hedge) || []).length })).filter((x) => x.n);
  if (hedges.some((x) => x.n >= 2) || hedges.reduce((n, x) => n + x.n, 0) >= 4) add("W25", (hedges.find((x) => x.n >= 2) ?? hedges[0]).b, `${hedges.reduce((n, x) => n + x.n, 0)} hedges on this screen`);
  first("W28", (t) => PAT.quip.test(t), "closing phrase", prose);
  first("W32", (t) => PAT.range.test(t), "covers everyone");
  first("W33", (t) => PAT.ing.test(t), "benefit tacked on to a fact", prose);
  first("W14", (t) => PAT.cta.test(t), "does not say what happens", acts);
  first("W15", (t) => PAT.arrow.test(t), "arrow after the words", acts);
  first("W34", (t) => wc(t) >= 5 && t.length < 60, (b) => `${wc(b.t)} words`, acts.filter((b) => b.act === "button" && b.lines <= 2 && d.boxes.some((x) => x.act === "button" && x.fill && Math.abs(x.y - b.y) < 30 && x.h < 70)));
  first("W16", (t) => PAT.smallPrint.test(t), "answers an objection nobody raised", prose);
  first("W17", (t) => PAT.empty.test(t) && t.length < 90, "stock empty line", [...prose, ...heads]);
  first("W18", (t) => PAT.vagueError.test(t), "names no cause");
  const titled = [...heads, ...acts].filter((b) => wc(b.t) >= 3), cap = titled.filter((b) => { const w = b.t.match(/[A-Za-z]{4,}/g) || []; return !b.tt && w.length >= 2 && w.filter((x) => /^[A-Z][a-z]/.test(x)).length / w.length >= 0.8; });
  if (titled.length >= 4 && cap.length > titled.length / 2) add("W19", cap[0], `${cap.length} of ${titled.length} labels`);
  const fields = d.controls.filter((c) => /^(input|select|textarea)$/.test(c.tag) && !/radio|checkbox/.test(c.type || ""));
  const notes = prose.filter((b) => b.tag !== "label" && b.tag !== "legend" && wc(b.t) >= 4 && b.fs <= 16 && fields.some((c) => (c.land ?? "") === (b.land ?? "") && b.y >= c.y + c.h - 2 && b.y - c.y - c.h <= 24 && Math.abs(b.x - c.x) < 24));
  const talk = own.find((b) => PAT.selfTalk.test(b.t));
  if (notes.length >= 2 || talk) add("W20", talk ?? notes[0], talk ? "text about the interface" : `${notes.length} helper lines under fields`);
  for (const h of heads) {
    const next = own.filter((b) => !b.h && !b.act && b.y >= h.y + h.hgt - 4 && b.y - h.y - h.hgt < 48 && Math.abs(b.x - h.x) < 24 && wc(b.t) >= 4).sort((a, b) => a.y - b.y)[0];
    if (!next) continue; const s = shared(h.t, next.t);
    if (s.n >= 2 && s.share >= 0.5) { add("W21", { ...next, t: `${h.t} / ${next.t}` }, `repeats ${s.hit.join(", ")}`); break; }
  }
  const mech = prose.filter((b) => wc(b.t) >= 12 && PAT.mechanism.test(b.t));
  if (mech.length) add("W22", mech[0], `${mech.length} block${mech.length > 1 ? "s" : ""} describing how it works inside`);
  // One plain line about where private data stays is fine, so the device wording needs two hits.
  const local = own.filter((b) => PAT.onDevice.test(b.t)), leak = own.find((b) => PAT.leakage.test(b.t)) ?? (local.length >= 2 ? local[0] : null);
  if (leak) add("W27", leak, "about the build, not the task");
  first("W29", (t) => PAT.signOff.test(t), "signature line", own.filter((b) => b.land === "footer"));
  first("W31", (t) => PAT.greeting.test(t), "greeting", heads.filter((h) => h.h <= 2));
  first("W36", (t) => PAT.cheer.test(t), "cheer in interface text");
  first("X07", (t) => PAT.residue.test(t), "leftover text");
  const dots = own.filter((b) => PAT.middleDot.test(b.t)), dash = own.find((b) => PAT.wordDash.test(b.t));
  if (dots.length >= 2 || dash) add("S15", dash ?? dots[0], dash ? "WORD, dash, fragment" : `${dots.length} strings joined with middle dots`);
}

// ---------- source rules ----------
const SWATCH = /#(?:264653|2a9d8f|e9c46a|f4a261|e76f51|457b9d|1d3557|f1faee|3b82f6|2563eb|ef4444|f59e0b|10b981|22c55e|6366f1|8b5cf6|0f172a|1e293b|64748b|94a3b8|e2e8f0|f8fafc)\b/gi;
function sourceRules(src) {
  const out = [];
  const add = (id, file, measured, text = "") => { if (!out.some((f) => f.id === id)) out.push({ id, y: null, el: file, text: text.replace(/\s+/g, " ").trim().slice(0, 70), measured }); };
  const css = src.css.map((c) => c.s).join("\n"), code = src.code.map((c) => c.s).join("\n");
  const rule = (id, test, why) => { const r = src.rules.find(test); if (r) add(id, `${r.file} ${r.sel.slice(0, 40)}`, why, r.body.slice(0, 70)); };
  const vars = {}; for (const m of strip(css).matchAll(/(--[\w-]+)\s*:\s*([^;{}]+)/g)) vars[m[1]] ??= m[2].trim();
  const full = (s, n = 0) => (n > 4 ? s : s.replace(/var\((--[\w-]+)[^)]*\)/g, (m, k) => (vars[k] ? full(vars[k], n + 1) : m)));
  const hexes = (s) => [...s.matchAll(/#([0-9a-f]{6})\b/gi)].map((m) => [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)));
  rule("C01", (r) => /gradient\(/.test(r.body) && !/progress|skel|bar/i.test(r.sel) && hexes(full((/(?:background(?:-image)?)\s*:[^;]*gradient[^;]*/.exec(r.body) || [""])[0])).filter((c) => BAND.violet(color(c))).length >= 1, "gradient with a violet stop");
  rule("C03", (r) => /(?<!backdrop-)filter\s*:\s*blur\(\s*(?:[3-9]\d|\d{3,})px/.test(r.body), "large blur on a decorative element");
  const sw = new Set((css.match(SWATCH) || []).map((s) => s.toLowerCase())); if (sw.size >= 2) add("C10", "css", `${sw.size} stock hexes`, [...sw].join(" "));
  if (/feTurbulence/.test(css + code + src.html) || /\b(?:grain|noise)(?:-overlay)?\.(?:png|svg|webp)/.test(css + src.html)) add("S20", "css or svg", "noise filter or image");
  if ((css.match(/#(?:ff5f5[67]|ff605c|febc2e|ffbd2e|ffbd44|28c840|27c93f|00ca4e)\b/gi) || []).length >= 3) add("S13", "css", "three traffic-light dots");
  rule("S22", (r) => (/first-letter/.test(r.sel) && /font-size\s*:\s*(?:[3-9]|\d\d)/.test(r.body)) || /writing-mode\s*:\s*vertical/.test(r.body), "drop cap or vertical text");
  rule("S24", (r) => /-webkit-text-stroke/.test(r.body) && /color\s*:\s*transparent|text-fill-color\s*:\s*transparent/.test(r.body), "outlined hollow text");
  rule("I02", (r) => /perspective\([^)]*\)[^;}]*rotate[XY3]/.test(r.body) && /mock|phone|device|screen|shot|img|figure/i.test(r.sel), "3D tilt");
  rule("M03", (r) => /:hover/.test(r.sel) && !/hover/.test(r.at) && /translateY\(\s*-|translate\(\s*0(?:px)?\s*,\s*-|scale\(\s*1\.0/.test(r.body), "moves on hover, outside @media (hover: hover)");
  rule("M04", (r) => /transition(?:-property)?\s*:\s*all\b/.test(r.body), "transition: all");
  const over = (s) => [...s.matchAll(/cubic-bezier\(\s*([^)]+)\)/g)].some((m) => { const [, a, , b] = m[1].split(",").map(Number); return a > 1.05 || b > 1.05 || a < -0.05 || b < -0.05; });
  rule("M05", (r) => over(r.body), "cubic-bezier passes its end value");
  if (/@keyframes\s+[\w-]*(?:marquee|ticker)|<marquee/i.test(css + src.html)) add("M06", "css", "marquee keyframes");
  if (/typed\.js|@keyframes\s+typ(?:ing|ewriter)/i.test(css + code)) add("M07", "css", "typing effect");
  const cu = /\b(?:countUp|CountUp|NumberTicker|animateValue|animateCount(?:er)?)\b/.exec(code); if (cu) add("M08", "src", cu[0]);
  const rise = /@keyframes\s+([\w-]*(?:fade-?(?:in-?)?up|rise|slide-?up|reveal)[\w-]*)/i.exec(css); if (rise && /IntersectionObserver/.test(code)) add("M01", "css", `keyframes ${rise[1]} started by an IntersectionObserver`);
  if (css) {
    if (/@keyframes|transition\s*:/.test(css) && !/prefers-reduced-motion/.test(css + code)) add("M10", "css", "animation with no prefers-reduced-motion rule");
    if (!/:focus-visible/.test(css) || !/:active/.test(css)) add("K14", "css", `no ${[!/:focus-visible/.test(css) && ":focus-visible", !/:active/.test(css) && ":active"].filter(Boolean).join(" or ")} rule`);
    rule("X09", (r) => /(?:^|[;\s{])(?:min-)?height\s*:\s*100vh/.test(r.body) && !/(?:^|,|\s)(?:html|body)\b/.test(r.sel) && !/100[sd]vh/.test(r.body), "100vh with no svh or dvh");
  }
  // In a hash-routed app "#" is the home screen, so it only counts as dead when nothing reads the hash.
  const dead = /hashchange|location\.hash/.test(code) ? /href="javascript:void/i : /href="#"|href="javascript:void/i;
  const pages = [{ file: "index.html", s: src.html }, ...src.dist];
  for (const p of pages) {
    const c = p.s.match(/<!--\s*(?:={2,}\s*)?(?:hero|features?|how it works|pricing|footer|header|nav(?:bar|igation)?|cta|faq|testimonials?|main content|stats?)(?:\s+section)?\s*(?:={2,}\s*)?-->/gi); if (c?.length >= 3) add("X01", p.file, `${c.length} section comments`, c[0]);
    const gen = /lovable(?:-tagger|\.dev)|gpt-engineer|v0\.dev|bolt\.new|create next app|vite \+ (?:react|ts)/i.exec(p.s); if (gen) add("X02", p.file, gen[0]);
    if (dead.test(p.s)) add("X06", p.file, "empty link target");
  }
  if (dead.test(code)) add("X06", "src", "empty link target");
  if (src.html) {
    const title = /<title>([^<]*)<\/title>/i.exec(src.html)?.[1].trim() ?? "", miss = [title.length < 3 && "title", !/rel="(?:shortcut )?icon"/i.test(src.html) && "icon", !/name="description"/i.test(src.html) && "description"].filter(Boolean);
    if (miss.length) add("X03", "index.html", `missing ${miss.join(", ")}`);
  }
  // strings the screens may never have reached (errors, empty states, sheets)
  for (const f of src.code) for (const { t, line } of strings(f.s)) {
    const where = `${f.file}:${line}`;
    if (PAT.vagueError.test(t)) add("W18", where, "names no cause", t);
    if (/\u2014/.test(t)) add("W05", where, "em dash", t);
    HYPE_RX.lastIndex = 0; const h = HYPE_RX.exec(t); if (h) add("W06", where, `"${h[0]}"`, t);
    if (PAT.residue.test(t)) add("X07", where, "leftover text", t);
    if (/\b(?:don['\u2019]t worry|you['\u2019]re all set|great job|well done)\b|[a-z]!$/i.test(t)) add("W36", where, "cheer in interface text", t);
  }
  return out;
}

function motionRules(m) {
  const out = [], by = new Map();
  const add = (id, a, measured) => out.push({ id, y: 0, el: a.on || "page", text: a.name ?? "", measured });
  for (const a of m.animations) if (a.kind === "CSSAnimation" || a.kind === "Animation") {
    const k = a.name ?? a.props.join("+");
    if (a.props.includes("opacity") && (a.props.includes("transform") || a.props.includes("translate")) && a.iterations !== "infinite") by.set(k, [...(by.get(k) ?? []), a]);
  }
  for (const [k, l] of by) if (l.length >= 3) { add("M01", l[0], `${l.length} elements enter with ${k || "the same keyframes"}`); break; }
  const loop = m.animations.find((a) => a.iterations === "infinite" && !/spin|load|skel|shimmer|progress|wait|caret|cursor/i.test(`${a.name} ${a.on}`));
  if (loop) add("M09", loop, `runs forever, ${Math.round(loop.ms)}ms a cycle`);
  const blink = (m.started ?? []).find((a) => a.ms > 0 && a.ms < 40);
  if (blink) add("M11", blink, `${blink.kind} runs for ${Math.round(blink.ms * 100) / 100}ms`);
  if (m.still) add("M12", { on: "page" }, "six frames over two seconds are identical");
  const jump = [...(m.jumps ?? [])].sort((a, b) => b.px - a.px)[0];
  if (jump) add("M13", { on: jump.on }, `${jump.on} moved ${jump.px}px and came back${m.jumps.length > 1 ? `, with ${m.jumps.length - 1} more` : ""}`);
  return out;
}

// ---------- run ----------
export function lint({ dumps, motion = [], src, contract = null, quality = {} }) {
  const states = (quality.states || []).map((s) => s.name);
  const def = states.find((s) => dumps.some((d) => d.state === s)) ?? ["home", "start"].find((s) => dumps.some((d) => d.state === s)) ?? dumps[0]?.state;
  const waived = new Set();
  if (contract) for (const [axis, v] of Object.entries(contract.axes || {})) for (const id of WAIVE[axis]?.[v] ?? []) waived.add(id);
  const css = src.css.map((c) => c.s).join("\n");
  const ctx = {
    contract, kinds: stackKinds(src), contractFonts: new Set((contract?.fonts || []).map((f) => norm(f.family))),
    // In a two-scheme design a dark ground at night is the user's choice, so ground rules look at the light twin.
    lightTwin: (d) => d.scheme === "dark" && dumps.some((o) => o.state === d.state && o.size === d.size && o.scheme === "light" && color(groundOf(o).c).L > 50),
    gridRules: src.rules.filter((r) => /gradient\([^;}]*?\b(?:1|1\.\d|2)px\s*,\s*transparent/.test(r.body) && (/background-size\s*:/.test(r.body) || /\/\s*\d+px/.test(r.body) || /repeating-/.test(r.body)) && !/skel|progress|select/.test(r.sel)),
    scrimRules: src.rules.filter((r) => /::(?:before|after)/.test(r.sel) && /\.[\w-]*(?:photo|hero|cover|image|img|media)/.test(r.sel) && /linear-gradient\(/.test(r.body)),
    sideRules: src.rules.filter((r) => /border-(?:left|inline-start)(?:-width)?\s*:\s*(?:[3-9]|1\d)px/.test(r.body)),
    stripeRules: src.rules.filter((r) => /repeating-(?:linear|conic)-gradient\(/.test(r.body) && !/skel|progress|chart|bar|track|lane|axis/.test(r.sel)),
  };
  const allow = (quality.lint?.allow || []).slice(0, GATE.maxExcuses), excused = [], waivedHits = new Set();
  const keep = (f) => {
    if (f.id[0] === "R") return true;
    if (waived.has(f.id)) { waivedHits.add(f.id); return false; }
    const a = allow.find((x) => x.rule === f.id && x.match && x.why && `${f.el} ${f.text}`.toLowerCase().includes(x.match.toLowerCase()));
    if (a) { if (!excused.includes(a)) excused.push(a); return false; }
    return true;
  };
  const screens = [], findings = [];
  for (const d of dumps) {
    const s = { state: d.state, size: d.size, scheme: d.scheme };
    const hits = screenRules({ ...d, isDefault: d.state === def }, ctx);
    if (d.size !== "desktop") for (const m of motion) if (m.state === d.state) hits.push(...motionRules(m));
    const kept = hits.filter(keep);
    const causes = (l) => [...new Set(l.filter((f) => RULES[f.id][0] !== "note").map((f) => RULES[f.id][1]))];
    const folded = kept.filter((f) => f.y < d.page.vh);
    screens.push({ ...s, isDefault: d.state === def, ids: [...new Set(kept.map((f) => f.id))], causes: causes(kept), foldCauses: causes(folded) });
    for (const f of kept) findings.push({ ...f, ...s, isDefault: d.state === def, fold: f.y < d.page.vh });
  }
  const code = src.present ? sourceRules(src).filter(keep) : [];
  for (const f of code) if (!findings.some((o) => o.id === f.id)) findings.push({ ...f, state: "source", size: "", scheme: "", fold: false });
  for (const f of findings) [f.level, f.cause, f.name, f.fix] = RULES[f.id];
  const sourceCauses = [...new Set(findings.filter((f) => f.state === "source" && f.level !== "note").map((f) => f.cause))];

  const home = screens.filter((s) => s.isDefault && s.size !== "desktop").sort((a, b) => b.foldCauses.length - a.foldCauses.length)[0];
  const worst = [...screens].sort((a, b) => b.causes.length - a.causes.length)[0];
  const reasons = [];
  const hard = [...new Set(findings.filter((f) => f.level === "block").map((f) => f.id))];
  if (hard.length) reasons.push(`blocking tell${hard.length > 1 ? "s" : ""}: ${hard.map((id) => `${id} ${RULES[id][2]}`).join("; ")}`);
  if (home && home.foldCauses.length >= GATE.fold) reasons.push(`${home.foldCauses.length} causes in the first phone viewport (limit ${GATE.fold - 1})`);
  if (worst && worst.causes.length >= GATE.screen) reasons.push(`${worst.causes.length} causes on ${worst.state} ${worst.size} ${worst.scheme} (limit ${GATE.screen - 1})`);
  if (sourceCauses.length >= GATE.source) reasons.push(`${sourceCauses.length} causes in source (limit ${GATE.source - 1})`);
  return {
    blocked: reasons.length > 0, reasons, gate: GATE,
    score: { fold: home?.foldCauses.length ?? 0, worst: worst?.causes.length ?? 0, source: sourceCauses.length, ids: new Set(findings.map((f) => f.id)).size, blocking: hard },
    screens, findings, excused, excusesOverLimit: Math.max(0, (quality.lint?.allow || []).length - GATE.maxExcuses), waived: [...waivedHits],
  };
}

const cell = (s) => String(s).replace(/\|/g, "/").replace(/\s+/g, " ").trim();
export function markdown(app, r, skipped) {
  const rows = new Map();
  for (const f of r.findings) (rows.get(f.id) ?? rows.set(f.id, []).get(f.id)).push(f);
  const rank = { block: 0, count: 1, note: 2 };
  const list = [...rows.values()].sort((a, b) => rank[a[0].level] - rank[b[0].level] || b.some((f) => f.fold) - a.some((f) => f.fold) || b.length - a.length);
  const out = [`# Tells: ${app}`, "", `**${r.blocked ? "Blocked" : "Pass"}.** First viewport ${r.score.fold} (block at ${GATE.fold}), worst screen ${r.score.worst} (block at ${GATE.screen}), source ${r.score.source} (block at ${GATE.source}), ${r.score.ids} distinct tells. Tells with one cause count once.`, ""];
  for (const x of r.reasons) out.push(`- ${cell(x)}`);
  if (skipped.length) out.push(`- Skipped: ${skipped.join("; ")}`);
  for (const a of r.excused) out.push(`- Excused: ${a.rule} "${cell(a.match)}" (${cell(a.why)})`);
  if (r.excusesOverLimit) out.push(`- ${r.excusesOverLimit} excuses ignored: at most ${GATE.maxExcuses} count`);
  if (r.waived.length) out.push(`- Chosen by direction.json, not counted: ${r.waived.join(", ")}`);
  out.push("", "Fix the ground and layout findings first: they clear several rows at once. Look an id up in design/tells.md.", "", "| id | level | what | where | measured | do this instead |", "|---|---|---|---|---|---|");
  const room = 78 - out.length;
  for (const l of list.slice(0, room)) {
    const f = l.find((x) => x.isDefault && x.size !== "desktop") ?? l.find((x) => x.size !== "desktop") ?? l[0], more = new Set(l.map((x) => x.state + x.size + x.scheme)).size - 1;
    out.push(`| ${f.id} | ${f.level} | ${cell(f.name)} | ${cell([f.state, f.size, f.scheme].filter(Boolean).join(" "))}${more ? ` (+${more})` : ""}: ${cell(f.el)}${f.text ? ` "${cell(f.text)}"` : ""} | ${cell(f.measured)} | ${cell(f.fix)} |`);
  }
  if (list.length > room) out.push(`${list.length - room} more in tells.json.`);
  return out.join("\n") + "\n";
}

function main(argv) {
  const [appDir, outDir] = argv.filter((a) => !a.startsWith("--"));
  if (!appDir || !outDir) { console.error("usage: node tools/quality/tells.mjs <app-dir> <out-dir> [--enforce]"); process.exit(2); }
  const json = (p) => (fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : null);
  const dom = path.join(outDir, "dom"), files = fs.existsSync(dom) ? fs.readdirSync(dom).filter((f) => f.endsWith(".json")).sort() : [];
  const dumps = [], motion = [], skipped = [];
  for (const f of files) {
    const j = json(path.join(dom, f));
    if (f.startsWith("motion-")) { motion.push(j); continue; }
    const m = /^(.*)-(phone|desktop)-(light|dark)\.json$/.exec(f);
    if (m && j.blocks) dumps.push({ ...j, state: m[1], size: m[2], scheme: m[3] });
  }
  const src = readSource(appDir), quality = json(path.join(appDir, "quality.json")) ?? {}, contract = json(path.join(appDir, "direction.json"));
  if (!dumps.length) skipped.push("screen rules (no page dumps)");
  if (!motion.length) skipped.push("motion rules M01, M09 and M11 to M13 (no motion dumps)");
  if (!src.present) skipped.push("source rules (no src or index.html)");
  if (!fs.existsSync(path.join(appDir, "dist"))) skipped.push("built HTML (no dist)");
  const r = lint({ dumps, motion, src, contract, quality });
  const app = path.basename(path.resolve(appDir)), md = markdown(app, r, skipped);
  fs.mkdirSync(path.join(outDir, "lint"), { recursive: true });
  fs.writeFileSync(path.join(outDir, "lint", "tells.json"), JSON.stringify({ app, skipped, ...r }, null, 1));
  fs.writeFileSync(path.join(outDir, "lint", "tells.md"), md);
  process.stdout.write(md);
  if (argv.includes("--enforce") && r.blocked) process.exitCode = 1;
}
if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) main(process.argv.slice(2));
