// The round "Held for you · Reserved" seal stamped on a reservation, drawn as SVG.

export function sealMark(word: string, id: string) {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.setAttribute("class", "seal");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = `<defs><path id="${id}" d="M50 50 m-34 0 a34 34 0 1 1 68 0 a34 34 0 1 1 -68 0"/></defs>`
    + `<circle class="seal-ring" cx="50" cy="50" r="46" pathLength="1"/>`
    + `<circle class="seal-inner" cx="50" cy="50" r="24" pathLength="1"/>`
    + `<text class="seal-text"><textPath href="#${id}" startOffset="0" textLength="206" lengthAdjust="spacing">${word.toUpperCase()} · RESERVED ·</textPath></text>`
    + `<path class="seal-check" d="M40 50.5 l7 7 l13 -15" pathLength="1"/>`;
  return svg;
}
