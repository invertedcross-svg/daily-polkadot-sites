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

// All that is left of a link that ran out: a plate with the last crust on it.
export const GONE = svg("gone", `
  <path class="shade" d="M6 53H57V57H6Z"/>
  <path class="bread" d="M2 42H58Q57 48 48 50L45 53H15L12 50Q3 48 2 42Z"/>
  <path class="shade" d="M46 42H58Q57 48 48 50L45 53H37Q46 50 46 42Z"/>
  <path d="M26 10L20 24"/><circle class="lettuce" cx="27.2" cy="7.4" r="3.8"/>
  <path class="bread" d="M9 34H26A5 5 0 0 0 30 42H11Q7 42 7 37Q7 34 9 34Z"/>
  <path class="cheese" d="M6 30H26A5 5 0 0 0 27 34L21 34L15 39L9 34Z"/>
  <path class="ham" d="M7 24.5H24A5 5 0 0 0 26 30H7Q3.6 30 3.6 27.2T7 24.5Z"/>
  <path class="lettuce" d="M8 17Q2 22.6 7.6 25Q12 26 15 22.6Q18 27 23.4 25A6 6 0 0 1 25 17Z"/>
  <path class="crumb" d="M35 37L41 34.5L44.6 41.6L37 42Z"/>
  <path class="cheese" d="M49 42L52 36.5L56 42Z"/>`);

const mark = (name: string, body: string) => `<svg class="mark ${name}" viewBox="0 0 20 20" aria-hidden="true" focusable="false">${body}</svg>`;
/** On a lunch logged after it happened: a clock. */
export const LATE = mark("late", '<circle cx="10" cy="10" r="8.4"/><path d="M10 5.2V10.4L13.4 12.4"/>');
/** On a lunch whose answer she changed: two arrows, one each way. */
export const CHANGED = mark("late", '<circle cx="10" cy="10" r="8.4"/><path d="M5.6 8H13.6L11.2 5.6M14.4 12.2H6.4L8.8 14.6"/>');
/** On a lunch a coworker backs up: a tick. */
export const BACKED = mark("backed", '<path d="M1.6 1.6H18.4V18.4H1.6Z"/><path d="M5.4 10.4L8.8 13.8L14.8 6.4"/>');
