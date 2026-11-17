// The relay map's ground: Ljubljana in ASCII, north up. Pure: no Herdr imports, so it can be tested.
//
// Two drawings, one for the sidebar and a wider one for the expanded map. "(x)" in a drawing is
// a site: a place a settlement can be pinned. Sites fill in the order of SITE_ORDER, so the first
// settlement is always Center. An occupied site shows "[n]" and one "*" per companion there (up
// to three), written over the drawing; a free one shows a faint dot.
// Everything is drawn as rows of text in the mono font, so nothing here depends on pixel sizes.

export const SITES = { a: "Center", b: "Šiška", c: "Bežigrad", d: "Moste", e: "Vič", f: "Rudnik", g: "Trnovo", h: "Šentvid", i: "Črnuče", j: "Polje" };
export const SITE_ORDER = Object.keys(SITES);

const COMPACT = [
  "  /\\  Šmarna gora           N",
  " /^^\\       ČRNUČE (i)      ^",
  "~~~~~~.__                   |",
  " (h)    '~~~~.___   S A V A",
  " ŠENTVID  .------'~~~~~.__",
  "       .-' BEŽIGRAD '-.   '~~~~~~~~",
  " ŠIŠKA.'     (c)       '. MOSTE",
  " (b)   |  ==#==ŽP=#==   |  (d)",
  "  ^^^  |              ~~|~~~~.",
  " ^^^^^ | CENTER (a)   ~'|    '~~~~~",
  " Tivoli|    ~~/^^\\~~~   | (j)",
  "  ^^^  |   ~ /Grad\\ ^^  | POLJE",
  " VIČ   '.~   ^^^^  ^^^.' Golovec",
  "  (e)    ~'-. TRNOVO .-'",
  "       ~~   '-(g)   -'  RUDNIK",
  "     ~~                 (f)",
  "   ~~  , , ,  B A R J E  , , ,",
  "~~~  , , , , , , , , , , , , ,",
];

const WIDE = [
  "        /\\                                                          N",
  "       /^^\\   Šmarna gora             ČRNUČE (i)                    ^",
  "~~~~._/^^^^\\_                                                       |",
  "     '~~~~~~.__                     S A V A",
  "  ŠENTVID    '~~~~~~~._______",
  "  (h)                 '~~~~~~~~~~~~~.________",
  "            .------------------------.       '~~~~~~~~~~~~~.____",
  "         .-'                          '-.                       '~~~~~~~~~~~",
  "       .'   ŠIŠKA (b)      BEŽIGRAD (c)   '.         BTC",
  "      /                                     \\        [##]",
  "     |   ^^^^        ==#=====#= ŽP =#====#== |   MOSTE (d)",
  "     |  ^^^^^^^                              |",
  "     | ^^Rožnik^    Tivoli                ~~~|~~~~~~~~~~.",
  "     |  ^^^^^^^       CENTER (a)      ~~~~'  |           '~~~~~~.  POLJE (j)",
  "     |   ^^^^         ~~~~.  /^^\\  ~~'       |                  '~~~~~~~~~~~~~~",
  "     |              ~~     '/Grad\\'   ^^^^   |",
  "      \\  VIČ (e)   ~        ^^^^^^  ^^^^^^^^/      Golovec",
  "       '.         ~  TRNOVO (g)   ^^^^^^^ .'",
  "         '-.    ~~                     .-'     RUDNIK (f)",
  "            '~~~-----------------------'",
  "        ~~~~",
  "   ~~~~~     , ,  , ,    L J U B L J A N S K O   B A R J E    , ,  , ,",
  "~~~~    , ,  , , ,  , ,  , , , ,  , , ,  , ,  , , , ,  , , ,  , ,  , , ,",
];

function parse(lines) {
  // wide enough for the longest row and for "[n]***" at every site
  const siteAt = (l) => { for (let i = 0; i + 2 < l.length; i++) if (l[i] === "(" && l[i + 2] === ")" && SITES[l[i + 1]]) return i; return -1; };
  const cols = Math.max(...lines.map((l) => Math.max(l.length, siteAt(l) < 0 ? 0 : siteAt(l) + 6)));
  const sites = {};
  const rows = lines.map((line, row) => {
    const chars = line.split("");
    while (chars.length < cols) chars.push(" ");
    for (let col = 0; col + 2 < chars.length; col++) {
      if (chars[col] === "(" && chars[col + 2] === ")" && SITES[chars[col + 1]]) {
        sites[chars[col + 1]] = { row, col };
        chars[col] = " "; chars[col + 1] = "."; chars[col + 2] = " ";
      }
    }
    return chars;
  });
  return { cols, rows, sites };
}

export const ART = { compact: parse(COMPACT), wide: parse(WIDE) };

/** The drawing that fits `width` px, and the text size to draw it at. A mono glyph is 0.6 em
 *  wide; 0.62 leaves a little room. */
export function fitArt(width) {
  const art = width >= ART.wide.cols * 0.62 * 9 ? ART.wide : ART.compact;
  const size = Math.max(8, Math.min(15, Math.floor(width / (art.cols * 0.62))));
  return { art, size };
}

/** "1".."9", then "A".."Z"; "+" past that. */
export function pinLabel(index) {
  return index < 9 ? String(index + 1) : index < 35 ? String.fromCharCode(65 + index - 9) : "+";
}

/** Which site each settlement gets: the i-th settlement the i-th site; null once sites run out. */
export function siteOf(index) {
  return SITE_ORDER[index] ?? null;
}

// An explicit set, not a Unicode property class: the mod runtime's regex engine may not have those.
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyzŠČŽšžč";
const isLetter = (ch) => LETTERS.includes(ch);

/** Draws `pins` on `art`. `pins`: [{ units: [address, ...] }] in settlement order.
 *  Returns rows of segments: { text, kind: "art" | "label" | "free" | "pin" | "unit", pin?, unit? }.
 *  Spaces are no-break spaces so a leading run is never trimmed. */
export function compose(art, pins) {
  return art.rows.map((chars, row) => {
    const cells = chars.map((ch) => ({ ch, kind: ch === "." ? "art" : isLetter(ch) ? "label" : "art", ref: null }));
    for (const [key, at] of Object.entries(art.sites)) {
      if (at.row !== row) continue;
      const index = SITE_ORDER.indexOf(key), pin = pins[index];
      if (!pin) { cells[at.col + 1] = { ch: "·", kind: "free", ref: null }; continue; }
      ["[", pinLabel(index), "]"].forEach((ch, k) => { cells[at.col + k] = { ch, kind: "pin", ref: index }; });
      pin.units.slice(0, 3).forEach((address, k) => {
        const col = at.col + 3 + k;
        if (col < cells.length) cells[col] = { ch: "*", kind: "unit", ref: address };
      });
    }
    const segments = [];
    for (const cell of cells) {
      const last = segments[segments.length - 1];
      const ch = cell.ch === " " ? " " : cell.ch;
      // spaces join whatever run they follow, so a row is a handful of segments, not one per word
      const joins = last && (cell.ch === " " ? last.kind !== "pin" && last.kind !== "unit" : cell.kind !== "unit" && last.kind === cell.kind && last.pin === (cell.kind === "pin" ? cell.ref : undefined));
      if (joins) last.text += ch;
      else if (cell.kind === "pin") segments.push({ text: ch, kind: "pin", pin: cell.ref });
      else if (cell.kind === "unit") segments.push({ text: ch, kind: "unit", unit: cell.ref });
      else segments.push({ text: ch, kind: cell.kind });
    }
    return segments;
  });
}
