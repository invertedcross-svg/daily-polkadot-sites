// The drawing: one oversized stacked sandwich, and what is left of it after lunch.
// Both sit on a 60 by 60 square in the page's own ink and colors.

/** `behind` in the drawing is whatever the sandwich sits on, so a bite shows the panel's own color. */
const svg = (name: string, body: string) => `<svg class="${name}" viewBox="0 0 60 60" aria-hidden="true" focusable="false">${body}</svg>`;

const LAYERS = `
  <path class="shade" d="M10 52H57V56H10Z"/>
  <path d="M30 12V7"/><circle class="lettuce" cx="30" cy="5.2" r="3.4"/>
  <path class="bread" d="M9 42H51Q53 42 53 44V49Q53 53 49 53H11Q7 53 7 49V44Q7 42 9 42Z"/>
  <path class="shade" d="M46 42H51Q53 42 53 44V49Q53 53 49 53H44Q46 48 46 42Z"/>
  <path class="cheese" d="M5 37H55L46 47.5L36 40L25 45L14 40Z"/>
  <path class="ham" d="M7 30H53Q57 30 57 33.5T53 37H7Q3 37 3 33.5T7 30Z"/>
  <path class="lettuce" d="M7 23Q1 29 7 31.5Q12 33 15 29Q18 34 23 33Q28 32 30 29Q33 34 38 33Q43 32 45 29Q49 33 54 31Q59 28 53 23Z"/>
  <path class="bread" d="M9 24Q7 24 7 22V19Q5 11 14 11H46Q55 11 53 19V22Q53 24 51 24Z"/>
  <path class="shade" d="M44 11H46Q55 11 53 19V22Q53 24 51 24H46Q48 17 44 11Z"/>`;

export const WHOLE = svg("whole", LAYERS);

// The same sandwich with three bites out of it, and the crumbs.
export const BITTEN = svg("bitten", `${LAYERS}
  <path class="behind" d="M35 -2V9A8 8 0 0 0 30 23A8.5 8.5 0 0 0 28 39A9 9 0 0 0 33 54V60H62V-2Z"/>
  <path d="M35 11A8 8 0 0 0 30 23A8.5 8.5 0 0 0 28 39A9 9 0 0 0 33 53"/>
  <path class="crumb" d="M42 48L48 45L52 50L45 53Z"/>
  <path class="crumb" d="M47 31L52 30L52 35L48 35.5Z"/>`);

// A plate from above. Empty, it waits for the lunch of the day she picked.
const DISH = `
  <circle class="shade" cx="32" cy="32" r="25"/>
  <circle class="bread" cx="29" cy="29" r="25"/>
  <circle cx="29" cy="29" r="17.5"/>`;
export const PLATE = svg("plate", DISH);
// All that is left of a link that ran out: crumbs, a scrap of cheese and the pick.
export const GONE = svg("gone", `${DISH}
  <path d="M20 38L34 22"/><circle class="lettuce" cx="36" cy="19.6" r="3.4"/>
  <path class="crumb" d="M19 24L25 21L28 26L22 29Z"/>
  <path class="crumb" d="M31 37L36 35L38 39L33 41Z"/>
  <path class="crumb" d="M25 40L28.4 39.4L28.6 42.4L25.6 42.8Z"/>
  <path class="cheese" d="M36 27L43 29L38 33Z"/>
  <path class="ham" d="M18 31L22 32.6L19.4 35Z"/>`);

const mark = (name: string, body: string) => `<svg class="mark ${name}" viewBox="0 0 20 20" aria-hidden="true" focusable="false">${body}</svg>`;
/** Something went wrong: a burst, as comics draw a bang. */
export const BANG = `<svg class="bang" viewBox="0 0 60 60" aria-hidden="true" focusable="false"><path class="shade" d="M30 2L36 14L47 6L46 19L58 20L49 30L58 40L46 41L47 54L36 46L30 58L24 46L13 54L14 41L2 40L11 30L2 20L14 19L13 6L24 14Z"/><path class="bread" d="M26 14H34L32.6 34H27.4ZM27 38H33V44H27Z"/></svg>`;
/** On a lunch logged after it happened: a clock. */
export const LATE = mark("late", '<circle cx="10" cy="10" r="8.4"/><path d="M10 5.2V10.4L13.4 12.4"/>');
/** On a lunch whose answer she changed: two arrows, one each way. */
export const CHANGED = mark("late", '<circle cx="10" cy="10" r="8.4"/><path d="M5.6 8H13.6L11.2 5.6M14.4 12.2H6.4L8.8 14.6"/>');
/** On a lunch a coworker backs up: a tick. */
export const BACKED = mark("backed", '<path d="M1.6 1.6H18.4V18.4H1.6Z"/><path d="M5.4 10.4L8.8 13.8L14.8 6.4"/>');
