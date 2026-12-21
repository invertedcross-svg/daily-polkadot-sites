// The drawing: one oversized stacked sandwich, and what is left of it after lunch.
// Both sit on a 60 by 60 square in the page's own ink and colors.

const svg = (name: string, body: string) => `<svg class="${name}" viewBox="0 0 60 60" aria-hidden="true" focusable="false">${body}</svg>`;

export const WHOLE = svg("whole", `
  <path class="shade" d="M10 52H57V56H10Z"/>
  <path d="M30 12V7"/><circle class="lettuce" cx="30" cy="5.2" r="3.4"/>
  <path class="bread" d="M9 42H51Q53 42 53 44V49Q53 53 49 53H11Q7 53 7 49V44Q7 42 9 42Z"/>
  <path class="shade" d="M46 42H51Q53 42 53 44V49Q53 53 49 53H44Q46 48 46 42Z"/>
  <path class="cheese" d="M5 37H55L46 47.5L36 40L25 45L14 40Z"/>
  <path class="ham" d="M7 30H53Q57 30 57 33.5T53 37H7Q3 37 3 33.5T7 30Z"/>
  <path class="lettuce" d="M7 23Q1 29 7 31.5Q12 33 15 29Q18 34 23 33Q28 32 30 29Q33 34 38 33Q43 32 45 29Q49 33 54 31Q59 28 53 23Z"/>
  <path class="bread" d="M9 24Q7 24 7 22V19Q5 11 14 11H46Q55 11 53 19V22Q53 24 51 24Z"/>
  <path class="shade" d="M44 11H46Q55 11 53 19V22Q53 24 51 24H46Q48 17 44 11Z"/>`);

// The last corner of the same sandwich, with two bites out of it, and the crumbs.
export const CRUMBS = svg("crumbs", `
  <path class="shade" d="M10 52H34V56H10Z"/>
  <path class="bread" d="M9 42H25Q24 47 29 47.5Q34 48 33 53H11Q7 53 7 49V44Q7 42 9 42Z"/>
  <path class="cheese" d="M5 37H23Q23 40 25 42H18L14 44L9 41Z"/>
  <path class="ham" d="M7 30H18Q17 35 23 37H7Q3 37 3 33.5T7 30Z"/>
  <path class="lettuce" d="M7 24Q1 29 7 31.5Q12 33 15 29L18 31Q18 27 14 24Z"/>
  <path class="crumb" d="M41 50L47 47L51 52L44 54.5Z"/>
  <path class="crumb" d="M48 37L53 36L53 41L49 41.5Z"/>
  <path class="crumb" d="M34 35L39 32L41 37L36 39Z"/>`);
