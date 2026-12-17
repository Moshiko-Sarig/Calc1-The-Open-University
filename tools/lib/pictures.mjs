// Still pictures for the notes: <!-- infi-picture: name --> in a note becomes
// one of these. One idea per picture, and colors keep their role everywhere:
// "first" (petrol) is the first vector or a row, "second" (pomegranate) is the
// second vector or a column, "result" (saffron) is what comes out.
// The canvas is narrow on purpose, so that labels stay readable on a phone.
const WIDTH = 420;
const round = (value) => Math.round(value * 10) / 10;

const label = (x, y, text, cls = "") => `<text class="pic-text ${cls}" x="${round(x)}" y="${round(y)}">${text}</text>`;
const math = (x, y, text, cls = "") => `<text class="pic-text pic-math ${cls}" direction="ltr" x="${round(x)}" y="${round(y)}">${text}</text>`;
const line = (from, to, cls) => `<line class="pic-line ${cls}" x1="${round(from[0])}" y1="${round(from[1])}" x2="${round(to[0])}" y2="${round(to[1])}"/>`;
const area = (points, cls) => `<polygon class="pic-area ${cls}" points="${points.map((point) => point.map(round).join(",")).join(" ")}"/>`;
const dot = ([x, y], cls) => `<circle class="pic-dot ${cls}" cx="${round(x)}" cy="${round(y)}" r="6"/>`;

function arrow(from, to, cls) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const [ux, uy] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
  const base = [to[0] - 12 * ux, to[1] - 12 * uy];
  const head = [to, [base[0] - 6 * uy, base[1] + 6 * ux], [base[0] + 6 * uy, base[1] - 6 * ux]];
  return line(from, base, cls) + `<polygon class="pic-head ${cls}" points="${head.map((point) => point.map(round).join(",")).join(" ")}"/>`;
}

// A patch of squared paper: at(x, y) turns coordinates into a canvas point.
function plane(originX, originY, unit, [x0, x1], [y0, y1]) {
  const at = (x, y) => [originX + x * unit, originY - y * unit];
  let grid = "";
  for (let x = x0; x <= x1; x += 1) grid += line(at(x, y0), at(x, y1), x === 0 ? "pic-axis" : "pic-grid");
  for (let y = y0; y <= y1; y += 1) grid += line(at(x0, y), at(x1, y), y === 0 ? "pic-axis" : "pic-grid");
  return { at, grid };
}

// A table of numbers; mark(row, column) names the color of a cell.
function table(x, y, size, rows, mark = () => "") {
  return rows.map((row, i) => row.map((value, j) => {
    const cls = mark(i, j);
    return `<rect class="pic-cell ${cls}" x="${x + j * size + 2}" y="${y + i * size + 2}" width="${size - 4}" height="${size - 4}" rx="7"/>`
      + math(x + (j + 0.5) * size, y + (i + 0.5) * size + 6, value, cls);
  }).join("")).join("");
}

// A value on its own card, for pictures of two routes to one answer.
const box = (x, y, width, text, cls) => `<rect class="pic-cell ${cls}" x="${x}" y="${y}" width="${width}" height="44" rx="10"/>` + math(x + width / 2, y + 29, text, cls);

function combinationWalk() {
  const { at, grid } = plane(80, 200, 70, [0, 4], [0, 2]);
  return { height: 240, body: grid
    + [0, 1, 2].map((x) => arrow(at(x, 0), at(x + 1, 0), "first") + math(at(x + 0.5, 0)[0], 224, "a", "first")).join("")
    + [0, 1].map((y) => arrow(at(3, y), at(3, y + 1), "second") + math(at(3, 0)[0] + 18, at(0, y + 0.5)[1] + 6, "b", "second")).join("")
    + arrow(at(0, 0), at(3, 2), "result is-dashed") + math(at(1.2, 0)[0], at(0, 1.35)[1], "3a+2b", "result") + math(at(3, 0)[0], 44, "(3,2)", "result") };
}

function dependentArrow() {
  const left = plane(50, 215, 40, [0, 3], [0, 4]);
  const right = plane(265, 215, 40, [0, 3], [0, 4]);
  // b lies exactly on a; it is drawn a few pixels aside so both are seen.
  const aside = ([x, y]) => [x + 8, y + 4];
  return { height: 280, body: left.grid + right.grid
    + arrow(left.at(0, 0), left.at(1, 2), "first") + arrow(aside(left.at(0, 0)), aside(left.at(2, 4)), "second")
    + math(left.at(0.2, 0)[0], left.at(0, 1.5)[1], "a", "first") + math(left.at(2.45, 0)[0], left.at(0, 2.6)[1], "b=2a", "second")
    + label(110, 245, "תלויים") + label(110, 267, "אותו ישר, כלום לא נוסף", "is-small")
    + area([right.at(0, 0), right.at(2, 0), right.at(2, 2), right.at(0, 2)], "result")
    + arrow(right.at(0, 0), right.at(2, 0), "first") + arrow(right.at(0, 0), right.at(0, 2), "second")
    + math(right.at(1, 0)[0], right.at(0, 0.25)[1], "a", "first") + math(right.at(0.35, 0)[0], right.at(0, 1.2)[1], "b", "second")
    + label(325, 245, "בלתי תלויים") + label(325, 267, "נפתח כיוון חדש", "is-small") };
}

function twoBases() {
  const left = plane(70, 190, 45, [-1, 2], [0, 3]);
  const right = plane(290, 190, 45, [-1, 2], [0, 3]);
  const go = (p, from, to, cls) => arrow(p.at(...from), p.at(...to), cls);
  return { height: 260, body: left.grid + right.grid
    + go(left, [0, 0], [1, 0], "first") + go(left, [1, 0], [1, 1], "second") + go(left, [1, 1], [1, 2], "second") + go(left, [1, 2], [1, 3], "second")
    + math(left.at(0.5, 0)[0], 210, "e₁", "first") + math(left.at(1.35, 0)[0], left.at(0, 1.4)[1], "e₂", "second")
    + go(right, [0, 0], [1, 1], "first") + go(right, [1, 1], [2, 2], "first") + go(right, [2, 2], [1, 3], "second")
    + math(right.at(0.8, 0)[0], right.at(0, 0.3)[1], "u", "first") + math(right.at(1.8, 0)[0], right.at(0, 1.3)[1], "u", "first") + math(right.at(1.75, 0)[0], right.at(0, 2.65)[1], "v", "second")
    + dot(left.at(1, 3), "result") + dot(right.at(1, 3), "result")
    + math(92, 244, "1·e₁+3·e₂", "result") + math(312, 244, "2·u+1·v", "result") };
}

function rowColumn() {
  const size = 56;
  const [x, y] = [126, 50];
  return { height: 226, body: table(x, y, size, [[1, 2, 3], [4, 5, 6]], (i, j) => (i === 1 && j === 2 ? "result" : i === 1 ? "first" : j === 2 ? "second" : ""))
    + [1, 2, 3].map((n, j) => math(x + (j + 0.5) * size, 38, n, j === 2 ? "second" : "is-muted")).join("")
    + [1, 2].map((n, i) => math(x - 18, y + (i + 0.5) * size + 6, n, i === 1 ? "first" : "is-muted")).join("")
    + label(58, y + 1.5 * size + 6, "שורה 2", "first") + label(x + 2.5 * size, 18, "עמודה 3", "second")
    + `<text class="pic-text pic-math result" direction="ltr" x="210" y="196">a<tspan class="pic-sub first" dy="5">2</tspan><tspan class="pic-sub second">3</tspan><tspan dy="-5"> = 6</tspan></text>` };
}

function rowMeetsColumn() {
  const size = 52;
  const column = (_, j) => (j === 0 ? "second" : "");
  return { height: 264, body: table(232, 44, size, [[4, 1], [1, 2]], column)
    + table(102, 164, size, [[2, 3]], () => "first") + table(232, 164, size, [[11, 8]], (_, j) => (j === 0 ? "result" : ""))
    + label(258, 32, "סל 1", "second") + label(310, 32, "סל 2", "is-muted")
    + label(372, 76, "תפוחים", "is-small") + label(372, 128, "אגסים", "is-small") + label(50, 196, "מחירים", "first")
    + math(210, 248, '<tspan class="first">2</tspan>·<tspan class="second">4</tspan> + <tspan class="first">3</tspan>·<tspan class="second">1</tspan> = <tspan class="result">11</tspan>') };
}

function squareFamily() {
  const size = 36;
  const one = (x, diagonal, name, note) => table(x, 14, size, diagonal.map((value, i) => diagonal.map((_, j) => (i === j ? value : 0))), (i, j) => (i === j ? "first" : "is-muted"))
    + label(x + 1.5 * size, 148, name) + label(x + 1.5 * size, 170, note, "is-small");
  return { height: 184, body: one(298, [1, 1, 1], "יחידה", "רק 1 באלכסון") + one(156, [5, 5, 5], "סקלרית", "אותו מספר") + one(14, [2, 7, 4], "אלכסונית", "כל מספר שהוא") };
}

function thereAndBack() {
  const square = (y) => area([[50, y], [110, y], [110, y + 60], [50, y + 60]], "first is-outlined");
  return { height: 290, body: square(30) + area([[270, 30], [390, 30], [390, 90], [270, 90]], "second is-outlined")
    + arrow([130, 46], [250, 46], "ink") + arrow([250, 80], [130, 80], "result")
    + math(190, 34, "A") + math(190, 104, "A⁻¹", "result") + label(210, 130, "נמתח לרוחב, ואפשר לכווץ בחזרה")
    + square(172) + line([270, 232], [330, 232], "second is-thick")
    + arrow([130, 188], [250, 188], "ink") + line([250, 222], [130, 222], "pic-axis is-dashed")
    + line([181, 213], [199, 231], "stop") + line([199, 213], [181, 231], "stop")
    + math(190, 176, "B") + label(210, 270, "נמעך לקו, ואין דרך חזרה") };
}

function zeroArea() {
  const left = plane(40, 170, 45, [0, 3], [0, 3]);
  const right = plane(245, 170, 45, [0, 3], [0, 3]);
  const aside = ([x, y]) => [x + 5, y + 5];
  return { height: 250, body: left.grid + right.grid
    + area([left.at(0, 0), left.at(2, 0), left.at(3, 1), left.at(1, 1)], "result")
    + arrow(left.at(0, 0), left.at(2, 0), "first") + arrow(left.at(0, 0), left.at(1, 1), "second")
    + math(left.at(1, 0)[0], 190, "(2,0)", "first") + math(left.at(0.8, 0)[0], left.at(0, 1.25)[1], "(1,1)", "second")
    + label(107, 216, "שטח 2", "result") + label(107, 238, "הפיכה", "is-small")
    + arrow(right.at(0, 0), right.at(1, 1), "first") + arrow(aside(right.at(0, 0)), aside(right.at(2, 2)), "second")
    + math(right.at(0.45, 0)[0], right.at(0, 1.25)[1], "(1,1)", "first") + math(right.at(2.45, 0)[0], right.at(0, 1.2)[1], "(2,2)", "second")
    + label(312, 216, "שטח 0", "result") + label(312, 238, "לא הפיכה", "is-small") };
}

function scaledLines() {
  const left = plane(50, 190, 28, [0, 4], [0, 6]);
  const right = plane(255, 190, 28, [0, 4], [0, 6]);
  return { height: 250, body: left.grid + right.grid
    + line(left.at(0, 0), left.at(3, 6), "first") + dot(left.at(1, 2), "first") + dot(left.at(2, 4), "result") + dot(left.at(0, 0), "first")
    + math(left.at(1.95, 0)[0], left.at(0, 1.7)[1], "(1,2)", "first") + math(left.at(3, 0)[0], left.at(0, 3.7)[1], "(2,4)", "result")
    + line(right.at(0, 1), right.at(2.5, 6), "second") + dot(right.at(1, 3), "second") + dot(right.at(2, 6), "result")
    + math(right.at(1.95, 0)[0], right.at(0, 2.7)[1], "(1,3)", "second") + math(right.at(1.05, 0)[0], right.at(0, 5.8)[1], "(2,6)", "result")
    + math(106, 214, "y=2x", "first") + label(106, 238, "נשארנו על הישר", "is-small")
    + math(311, 214, "y=2x+1", "second") + label(311, 238, "יצאנו מהישר", "is-small") };
}

function unionOrSum() {
  const { at, grid } = plane(110, 70, 46, [-1, 5], [-3, 1]);
  return { height: 264, body: area([at(-1, 1), at(5, 1), at(5, -3), at(-1, -3)], "result") + grid
    + line(at(-1, 0), at(5, 0), "first is-wide") + line(at(0, 1), at(0, -3), "second is-wide")
    + arrow(at(0, 0), at(4, 0), "first") + arrow(at(4, 0), at(4, -2), "second") + dot(at(4, -2), "result")
    + math(at(4.7, 0)[0], at(0, 0.25)[1], "U", "first") + math(at(-0.4, 0)[0], at(0, -2.7)[1], "W", "second")
    + math(at(2, 0)[0], at(0, 0.25)[1], "(4,0)", "first") + math(at(3.35, 0)[0], at(0, -1.15)[1], "(0,-2)", "second")
    + math(at(4, 0)[0], at(0, -2.6)[1], "(4,-2)", "result") + label(210, 250, "איחוד: רק שני הצירים. סכום: כל המישור.") };
}

function rankCount() {
  const size = 42;
  const chosen = (_, j) => (j === 0 || j === 2 ? "second" : "");
  const pivot = (i, j) => ((i === 0 && j === 0) || (i === 1 && j === 2) ? "result" : "is-muted");
  return { height: 190, body: table(10, 40, size, [[1, 2, 1, 0], [2, 4, 3, 1]], chosen) + table(242, 40, size, [[1, 2, 1, 0], [0, 0, 1, 1]], pivot)
    + arrow([186, 82], [234, 82], "ink") + label(210, 66, "דירוג", "is-small")
    + label(94, 26, "המטריצה") + label(326, 26, "אחרי דירוג")
    + label(94, 150, "2 עמודות שפורשות", "second") + label(326, 150, "2 איברים פותחים", "result") + label(210, 180, "הדרגה היא 2") };
}

function missingOrExtra() {
  const panel = (x) => plane(x, 120, 42, [0, 2], [0, 2]);
  const [extra, basis, missing] = [panel(24), panel(168), panel(312)];
  const all = (p) => area([p.at(0, 0), p.at(2, 0), p.at(2, 2), p.at(0, 2)], "result");
  const go = (p, to, cls) => arrow(p.at(0, 0), p.at(...to), cls);
  const name = (p, x, y, text, cls) => math(p.at(x, 0)[0], p.at(0, y)[1], text, cls);
  const under = (p, title, note) => label(p.at(1, 0)[0], 168, title) + label(p.at(1, 0)[0], 190, note, "is-small");
  return { height: 206, body: all(extra) + all(basis) + [extra, basis, missing].map((p) => p.grid + go(p, [1, 0], "first") + name(p, 0.6, -0.5, "1", "first")).join("")
    + go(extra, [1, 1], "second") + go(extra, [0, 1], "ink") + name(extra, 1.35, 1.2, "1+x", "second") + name(extra, 0.25, 1.2, "x", "")
    + go(basis, [1, 1], "second") + name(basis, 1.35, 1.2, "1+x", "second")
    + under(missing, "חסר", "תקועים על קו") + under(basis, "בסיס", "בדיוק מספיק") + under(extra, "מיותר", "יש שתי דרכים") };
}

function twoRoutes() {
  return { height: 212, body: box(20, 34, 150, "(3,2) , (1,4)", "first") + box(290, 34, 110, "(4,6)", "first")
    + box(20, 154, 150, "5 , 5", "second") + box(290, 154, 110, "10", "result")
    + arrow([180, 56], [280, 56], "ink") + arrow([180, 176], [280, 176], "ink") + arrow([95, 86], [95, 146], "ink") + arrow([345, 86], [345, 146], "ink")
    + label(230, 44, "מחברים", "is-small") + label(230, 164, "מחברים", "is-small") + math(78, 122, "T") + math(362, 122, "T") };
}

function kernelLines() {
  const from = plane(56, 120, 38, [-1, 3], [-2, 2]);
  const to = plane(294, 158, 38, [-1, 2], [-1, 3]);
  return { height: 252, body: from.grid + to.grid
    + line(from.at(-1, 1), from.at(2, -2), "second is-wide") + line(from.at(0, 2), from.at(3, -1), "first is-wide")
    + dot(from.at(0, 0), "second") + dot(from.at(1, -1), "second") + dot(from.at(2, 0), "first") + dot(from.at(3, -1), "first")
    + arrow([184, 120], [244, 120], "ink") + math(214, 108, "T")
    + line(to.at(-0.5, -1), to.at(1.5, 3), "result") + dot(to.at(0, 0), "second") + dot(to.at(1, 2), "first")
    + math(to.at(-0.5, 0)[0], to.at(0, 0.25)[1], "0", "second") + math(to.at(1.75, 0)[0], to.at(0, 1.6)[1], "(2,4)", "first")
    + label(94, 222, "הגרעין: כולו הולך ל-0", "second is-small") + label(94, 244, "כל הקו הולך ל-(2,4)", "first is-small") + label(313, 222, "התמונה: הישר", "result is-small") + label(313, 244, "שאפשר להגיע אליו", "result is-small") };
}

function spanLine() {
  const { at, grid } = plane(140, 130, 40, [-3, 6], [-2, 3]);
  const name = (x, y, text, cls) => math(at(x, 0)[0], at(0, y)[1], text, cls);
  return { height: 250, body: grid + line(at(-3, -1.5), at(6, 3), "result is-wide")
    + [[-2, -1], [4, 2], [6, 3]].map((point) => dot(at(...point), "result")).join("") + arrow(at(0, 0), at(2, 1), "first") + dot(at(0, 1), "second")
    + name(2.5, 0.45, "(2,1)", "first") + name(4.6, 1.45, "(4,2)", "result") + name(-1.4, -1.6, "(-2,-1)", "result") + name(-0.75, 1.05, "(0,1)", "second")
    + label(210, 238, "סימנו חץ אחד, והישר כולו נכנס איתו") };
}

function sameSize() {
  const panel = (x) => plane(x, 120, 42, [0, 2], [0, 2]);
  const [three, skew, plain] = [panel(24), panel(168), panel(312)];
  const name = (p, x, y, text, cls) => math(p.at(x, 0)[0], p.at(0, y)[1], text, cls);
  const under = (p, title, note) => label(p.at(1, 0)[0], 168, title) + label(p.at(1, 0)[0], 190, note, "is-small");
  return { height: 206, body: [three, skew, plain].map((p) => p.grid + arrow(p.at(0, 0), p.at(1, 0), "first") + name(p, 0.55, -0.5, "1", "first")).join("")
    + arrow(plain.at(0, 0), plain.at(0, 1), "second") + name(plain, 0.3, 1.1, "x", "second")
    + arrow(skew.at(0, 0), skew.at(1, 1), "second") + name(skew, 1.35, 1.2, "1+x", "second")
    + arrow(three.at(1, 0), three.at(1, 1), "second") + name(three, 1.35, 0.4, "x", "second")
    + arrow(three.at(1, 1), three.at(0, 0), "result") + name(three, 0.85, 1.3, "-(1+x)", "result")
    + under(plain, "2 איברים", "בסיס") + under(skew, "2 איברים", "גם בסיס") + under(three, "3 איברים", "חזרנו להתחלה") };
}

function sameRecipe() {
  const from = plane(30, 150, 34, [0, 3], [0, 3]);
  const to = plane(236, 206, 20, [0, 6], [0, 9]);
  const walk = (p, one, two) => {
    let here = [0, 0];
    return [one, one, one, two, two].map((step, i) => {
      const next = [here[0] + step[0], here[1] + step[1]];
      const drawn = arrow(p.at(...here), p.at(...next), i < 3 ? "first" : "second");
      here = next;
      return drawn;
    }).join("") + dot(p.at(...here), "result");
  };
  return { height: 260, body: from.grid + to.grid + walk(from, [1, 0], [0, 1]) + walk(to, [2, 1], [0, 3])
    + math(81, 172, "1", "first") + math(146, 120, "x", "second") + math(100, 72, "3+2x", "result")
    + arrow([164, 110], [222, 110], "ink") + math(193, 98, "T")
    + math(326, 196, "(2,1)", "first") + math(384, 116, "(0,3)", "second") + math(384, 32, "(6,9)", "result")
    + label(210, 248, "אותו מתכון בשני הצדדים: 3 מזה ו-2 מזה") };
}

function matching() {
  // Every arrow goes from an input (left dots) to an output (right dots).
  const panel = (x, inputs, outputs, title, note) => {
    const at = (side, row, count) => [x + 18 + side * 84, 70 + (row - (count - 1) / 2) * 40];
    const reached = new Set(inputs);
    return inputs.map((target, i) => {
      const [from, to] = [at(0, i, inputs.length), at(1, target, outputs)];
      const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
      const unit = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
      return arrow([from[0] + 10 * unit[0], from[1] + 10 * unit[1]], [to[0] - 10 * unit[0], to[1] - 10 * unit[1]], "ink") + dot(from, "first");
    }).join("") + Array.from({ length: outputs }, (_, i) => dot(at(1, i, outputs), reached.has(i) ? "result" : "second")).join("")
      + label(x + 60, 156, title) + label(x + 60, 178, note, "is-small");
  };
  return { height: 194, body: panel(290, [0, 1, 2], 3, "איזומורפיזם", "לכל אחד בן זוג") + panel(150, [0, 1, 1], 2, "לא חח״ע", "שניים לאותו יעד") + panel(10, [0, 1], 3, "לא על", "יעד בלי מקור") };
}

function undoShift() {
  const { at, grid } = plane(32, 150, 44, [0, 8], [0, 3]);
  const beside = ([x, y], dx, dy) => [x + dx, y + dy];
  return { height: 218, body: grid + line(at(5, 0), at(5, 2), "first is-dashed") + line(at(7, 0), at(7, 2), "second is-dashed") + dot(at(5, 2), "first") + dot(at(7, 2), "second")
    + arrow(beside(at(5, 2), 10, -10), beside(at(7, 2), -8, -10), "ink") + arrow(beside(at(7, 2), -10, 12), beside(at(5, 2), 12, 12), "result")
    + math(at(6, 0)[0], at(0, 2.45)[1], "T") + math(at(6.1, 0)[0], at(0, 1.2)[1], "S", "result")
    + math(at(4.35, 0)[0], at(0, 1.9)[1], "(5,2)", "first") + math(at(7.55, 0)[0], at(0, 1.4)[1], "(7,2)", "second")
    + label(210, 180, "T מוסיפה את הגובה ימינה") + label(210, 204, "S מחסירה אותו, וחזרנו", "result") };
}

function coordinateRoute() {
  return { height: 222, body: box(20, 34, 140, "2-x+3x²", "first") + box(300, 34, 100, "(2,4)", "result")
    + box(20, 160, 140, "(2,-1,3)", "second") + box(300, 160, 100, "(2,4)", "result")
    + arrow([170, 56], [290, 56], "ink") + arrow([170, 182], [290, 182], "ink") + arrow([90, 86], [90, 152], "ink") + arrow([350, 86], [350, 152], "ink")
    + math(230, 44, "L") + label(230, 170, "כפל במטריצה", "is-small") + label(140, 124, "מקדמים", "is-small") + label(290, 124, "רכיבים", "is-small") };
}

function rowRecipe() {
  const rows = (x, y, values, order) => table(x, y, 48, values, (i) => order[i]);
  const step = (y, values, swapped, note) => rows(20, y, values, ["first", "second"]) + rows(304, y, swapped, ["second", "first"])
    + arrow([134, y + 48], [286, y + 48], "ink") + label(210, y + 34, note);
  return { height: 270, body: step(34, [[1, 0], [0, 1]], [[0, 1], [1, 0]], "מחליפים שורות")
    + math(68, 24, "I") + math(352, 24, "E")
    + step(166, [[1, 2], [3, 4]], [[3, 4], [1, 2]], "כופלים ב-E משמאל")
    + math(68, 156, "A") + math(352, 156, "EA") };
}

function oneAnswer() {
  const bad = plane(50, 180, 38, [0, 3], [0, 4]);
  const good = plane(262, 180, 38, [0, 3], [0, 4]);
  const aside = ([x, y]) => [x + 8, y + 4];
  const name = (p, x, y, text, cls) => math(p.at(x, 0)[0], p.at(0, y)[1], text, cls);
  return { height: 238, body: bad.grid + good.grid
    + arrow(good.at(0, 0), good.at(1, 0), "first") + arrow(good.at(1, 0), good.at(2, 1), "second") + arrow(good.at(2, 1), good.at(3, 2), "second")
    + dot(good.at(3, 2), "result") + name(good, 2.75, 2.4, "(3,2)", "result")
    + label(319, 208, "הפיכה") + label(319, 230, "דרך אחת לכל נקודה", "is-small")
    + arrow(bad.at(0, 0), bad.at(1, 2), "first") + arrow(aside(bad.at(0, 0)), aside(bad.at(2, 4)), "second")
    + dot(bad.at(3, 1), "result") + name(bad, 2.65, 0.4, "(3,1)", "result")
    + label(107, 208, "לא הפיכה") + label(107, 230, "אין דרך אל (3,1)", "is-small") };
}

function areaFactor() {
  const { at, grid } = plane(250, 150, 46, [0, 3], [0, 2]);
  const from = plane(40, 150, 46, [0, 1], [0, 1]);
  const square = (p, x, y) => area([p.at(x, y), p.at(x + 1, y), p.at(x + 1, y + 1), p.at(x, y + 1)], "result");
  const cells = [0, 1].flatMap((y) => [0, 1, 2].map((x) => [x, y]));
  return { height: 212, body: square(from, 0, 0) + from.grid + cells.map(([x, y]) => square({ at }, x, y)).join("") + grid
    + arrow(from.at(0, 0), from.at(1, 0), "first") + arrow(from.at(0, 0), from.at(0, 1), "second")
    + arrow(at(0, 0), at(3, 0), "first") + arrow(at(0, 0), at(0, 2), "second")
    + cells.map(([x, y], i) => math(at(x + 0.5, 0)[0], at(0, y + 0.5)[1] + 6, i + 1, "result")).join("")
    + math(from.at(0.5, 0)[0], from.at(0, 0.5)[1] + 6, "1", "result")
    + arrow([116, 104], [216, 104], "ink") + math(at(1.5, 0)[0], 176, "3", "first") + math(at(0, 0)[0] - 16, at(0, 1)[1] + 6, "2", "second")
    + label(63, 202, "שטח 1") + label(at(1.5, 0)[0], 202, "שטח 6") };
}

function oneSurvivor() {
  const rows = [[2, 0, 1], [3, 5, 4], [1, 0, 6]];
  const mark = (i, j) => i === 1 && j === 1 ? "second" : i === 1 || j === 1 ? "is-muted" : "result";
  return { height: 224, body: table(14, 20, 50, rows, mark)
    + arrow([184, 95], [236, 95], "ink") + math(262, 102, "5", "second") + math(284, 102, "·")
    + table(300, 45, 50, [[2, 1], [1, 6]], () => "result")
    + label(89, 206, "מוחקים שורה ועמודה") + math(330, 206, "5 · (12 - 1) = 55", "result") };
}

function rowMoves() {
  const panel = (x, y, one, two, title, value) => {
    const p = plane(x, y, 66, [0, 2], [0, 1]);
    return area([p.at(0, 0), p.at(...one), p.at(one[0] + two[0], one[1] + two[1]), p.at(...two)], "result") + p.grid
      + arrow(p.at(0, 0), p.at(...one), "first") + arrow(p.at(0, 0), p.at(...two), "second")
      + label(x + 82, y + 28, title) + math(x + 14, y + 28, value, "result");
  };
  return { height: 244, body: panel(250, 86, [1, 0], [0, 1], "מתחילים", "1") + panel(38, 86, [0, 1], [1, 0], "מחליפים", "-1")
    + panel(250, 206, [2, 0], [0, 1], "שורה פי 2", "2") + panel(38, 206, [1, 0], [1, 1], "מוסיפים שורה", "1") };
}

function sameStretch() {
  const panel = (x, first, second, rows, note) => {
    const p = plane(x, 110, 52, [0, 3], [0, 1]);
    return area([p.at(0, 0), p.at(2, 0), p.at(2, 1), p.at(0, 1)], "result") + p.grid
      + arrow(p.at(1, 0), p.at(2, 0), "result is-dashed")
      + arrow(p.at(0, 0), p.at(...first), "first") + arrow(p.at(0, 0), p.at(...second), "second")
      + table(x + 30, 134, 48, rows, (i, j) => j ? "second" : "first") + label(x + 78, 258, note, "is-small");
  };
  return { height: 270, body: label(210, 30, "אותה פעולה: הרוחב נמתח פי 2")
    + panel(20, [1, 0], [0, 1], [[2, 0], [0, 1]], "הרוחב ראשון בבסיס")
    + panel(244, [0, 1], [1, 0], [[1, 0], [0, 2]], "הרוחב שני בבסיס") };
}

function sameCrossing() {
  const panel = (x) => plane(x, 176, 38, [0, 4], [0, 4]);
  const [before, after] = [panel(30), panel(238)];
  const name = (p, x, y, text, cls) => math(p.at(x, 0)[0], p.at(0, y)[1], text, cls);
  return { height: 232, body: before.grid + after.grid
    + [before, after].map((p) => line(p.at(0, 3), p.at(3, 0), "first is-wide")).join("")
    + line(before.at(0, 0), before.at(2, 4), "second is-wide") + line(after.at(0, 2), after.at(4, 2), "second is-wide")
    + [before, after].map((p) => dot(p.at(1, 2), "result") + name(p, 1.75, 2.25, "(1,2)", "result") + name(p, 3.1, 0.7, "x+y=3", "first")).join("")
    + name(before, 2.95, 3.5, "2x-y=0", "second") + name(after, 3.4, 2.25, "y=2", "second")
    + label(106, 214, "לפני הדירוג") + label(314, 214, "אחרי הדירוג") };
}

function throughZero() {
  const panel = (x) => plane(x, 98, 38, [-2, 2], [-2, 2]);
  const [many, one] = [panel(106), panel(314)];
  const name = (p, x, y, text, cls) => math(p.at(x, 0)[0], p.at(0, y)[1], text, cls);
  const aside = ([x, y]) => [x + 4, y - 4];
  return { height: 238, body: many.grid + one.grid
    + line(one.at(-2, 2), one.at(2, -2), "first is-wide") + line(one.at(-2, -2), one.at(2, 2), "second is-wide") + dot(one.at(0, 0), "result")
    + name(one, -1.1, -1.75, "x-y=0", "second") + name(one, -0.9, 1.6, "x+y=0", "first")
    + line(many.at(-2, 2), many.at(2, -2), "first is-wide") + line(aside(many.at(-2, 2)), aside(many.at(2, -2)), "second is-wide")
    + [-1, 0, 1].map((t) => dot(many.at(-t, t), "result")).join("")
    + name(many, -1, -0.95, "x+y=0", "first") + name(many, 1, 0.85, "2x+2y=0", "second")
    + label(314, 206, "רק האפס") + label(314, 228, "הישרים נפגשים פעם אחת", "is-small")
    + label(106, 206, "יש עוד פתרונות") + label(106, 228, "שני הישרים הם אותו ישר", "is-small") };
}

function clockSteps() {
  const at = (hour, radius) => [210 + radius * Math.sin(hour * 2 * Math.PI / 5), 128 - radius * Math.cos(hour * 2 * Math.PI / 5)];
  const color = { 3: "first", 2: "result" };
  return { height: 262, body: [0, 1, 2, 3, 4].map((hour) => {
    const [x, y] = at(hour, 84);
    const cls = color[hour] || "";
    return `<rect class="pic-cell ${cls}" x="${round(x - 21)}" y="${round(y - 21)}" width="42" height="42" rx="21"/>` + math(x, y + 6, hour, cls);
  }).join("")
    + [3, 4, 5, 6].map((hour, i) => {
      const [from, to] = [at(hour + 0.28, 84), at(hour + 0.72, 84)];
      const [x, y] = at(hour + 0.5, 100);
      return arrow(from, to, "second") + math(x, y + 6, `+${i + 1}`, "second");
    }).join("")
    + math(210, 130, "3+4=7") + math(210, 154, "7 → 2", "result") + label(72, 226, "מתחילים ב-3") + label(350, 226, "נוחתים על 2") };
}

function complexAddress() {
  const { at, grid } = plane(90, 190, 56, [0, 4], [0, 3]);
  return { height: 238, body: grid + arrow(at(0, 0), at(3, 0), "first") + arrow(at(3, 0), at(3, 2), "second") + dot(at(3, 2), "result")
    + math(at(1.5, 0)[0], 216, "Re z = 3", "first") + math(at(3.6, 0)[0] + 16, at(0, 0.95)[1], "Im z = 2", "second")
    + math(at(3, 0)[0], at(0, 2.3)[1], "z = 3+2i", "result") };
}

function mirrorImage() {
  const { at, grid } = plane(70, 136, 36, [0, 6], [-3, 3]);
  return { height: 272, body: grid + line(at(4, 3), at(4, -3), "ink is-dashed")
    + arrow(at(0, 0), at(4, 3), "first") + arrow(at(0, 0), at(4, -3), "second")
    + dot(at(4, 3), "first") + dot(at(4, -3), "second")
    + math(at(5.4, 0)[0], at(0, 2.8)[1], "z = 4+3i", "first") + math(at(5.4, 0)[0], at(0, -3)[1], "z̄ = 4-3i", "second")
    + math(at(1.6, 0)[0], at(0, 1.75)[1], "5", "result") + math(at(1.6, 0)[0], at(0, -2.1)[1], "5", "result")
    + label(354, 140, "הציר הממשי: המראה", "is-small") };
}

const PICTURES = {
  "combination-walk": [combinationWalk, "שלושה צעדי a ימינה ושני צעדי b למעלה מגיעים לנקודה (3,2).", "צירוף לינארי הוא הליכה: שלושה צעדי a, שני צעדי b, והחץ המקווקו הוא הקיצור."],
  "dependent-arrow": [dependentArrow, "משמאל a ו-b על אותו ישר. מימין a ו-b בכיוונים שונים ופורשים מישור.", "משמאל b ממשיך באותו כיוון של a. מימין הוא פותח כיוון חדש, ואפשר להגיע לכל המישור. (b מוזז מעט כדי שיראו את שניהם.)"],
  "two-bases": [twoBases, "אותה נקודה מושגת בצעד e1 ושלושה צעדי e2, או בשני צעדי u וצעד v.", "אותה נקודה, שני מסלולים. החלפנו בסיס, ולכן התחלפו המספרים ולא הנקודה."],
  "row-column": [rowColumn, "טבלה של שתי שורות ושלוש עמודות. שורה 2 ועמודה 3 נפגשות בתא שבו 6.", "המספר הראשון אומר באיזו שורה, השני באיזו עמודה. התא הוא מקום המפגש."],
  "row-meets-column": [rowMeetsColumn, "שורת המחירים 2,3 פוגשת את עמודת סל 1 שבה 4,1 ונותנת 11.", "שורה פוגשת עמודה: כופלים בזוגות, מחברים, וכותבים בתא שבו הן נפגשות."],
  "square-family": [squareFamily, "שלוש מטריצות 3 על 3 עם אפסים מחוץ לאלכסון: יחידה, סקלרית ואלכסונית.", "בשלושתן יש אפסים מחוץ לאלכסון. כל יחידה היא סקלרית, וכל סקלרית היא אלכסונית."],
  "there-and-back": [thereAndBack, "למעלה ריבוע נמתח למלבן וחוזר. למטה ריבוע נמעך לקטע ואינו חוזר.", "הפיכה פירושה שיש דרך חזרה. כשהצורה נמעכה לקו, כבר אי אפשר לדעת מאיפה כל נקודה הגיעה."],
  "zero-area": [zeroArea, "משמאל שתי העמודות פורשות מקבילית ששטחה 2. מימין הן על אותו ישר והשטח 0.", "שני החצים הם עמודות המטריצה. כשהם על אותו ישר אין ביניהם שטח, והדטרמיננטה היא 0."],
  "scaled-lines": [scaledLines, "על הישר y=2x הכפלת (1,2) בשתיים נותנת נקודה על הישר. על y=2x+1 הכפלת (1,3) נותנת נקודה מחוץ לישר.", "הכפלנו נקודה פי 2. תת-מרחב לא נותן לצאת, והישר שאינו עובר בראשית כבר נכשל."],
  "union-or-sum": [unionOrSum, "הציר האופקי U והאנכי W. הנקודה (4,-2) אינה על אף ציר, אבל היא סכום של (4,0) ושל (0,-2).", "הנקודה לא נמצאת על אף אחד מהצירים, אבל מגיעים אליה בצעד אחד מכל ציר."],
  "rank-count": [rankCount, "מטריצה של שתי שורות וארבע עמודות, ולידה הצורה המדורגת עם איברים פותחים בעמודות 1 ו-3.", "האיברים הפותחים מסמנים אילו עמודות לקחת מהמטריצה המקורית: הראשונה והשלישית."],
  "missing-or-extra": [missingOrExtra, "שלוש רשימות: 1 לבד נותן קו, 1 ו-1+x נותנים את כל המישור, ו-1, x, 1+x נותנים את המישור עם חץ מיותר.", "כל פולינום a+bx הוא נקודה: a ימינה ו-b למעלה. בסיס מגיע לכולן, ובדרך אחת בלבד."],
  "two-routes": [twoRoutes, "שני מסלולים מהזוגות (3,2) ו-(1,4): לחבר ואז להפעיל T, או להפעיל T ואז לחבר. שניהם מגיעים ל-10.", "כאן T מחברת את שני הרכיבים. בשני המסלולים מגיעים ל-10, וזה מה שלינאריות מבטיחה תמיד."],
  "kernel-lines": [kernelLines, "משמאל שני ישרים מקבילים של קלטים. אחד נשלח כולו לאפס והשני נשלח כולו ל-(2,4). מימין ישר התמונה.", "כל אחד משני הקווים מתכווץ לפלט אחד. הקו שמגיע ל-0 הוא הגרעין."],
  "span-line": [spanLine, "החץ (2,1) והישר שלם דרך הראשית שכל הכפולות שלו יוצרות. הנקודה (0,1) מחוץ לישר.", "הספאן של חץ אחד הוא כל הכפולות שלו. הנקודה (0,1) נשארת בחוץ, כי אין מקדם שמגיע אליה."],
  "same-size": [sameSize, "שני בסיסים של שני איברים כל אחד, ולידם שלושה וקטורים שהליכה לאורכם חוזרת לראשית.", "לשני הבסיסים אותו גודל. עם וקטור שלישי כבר אפשר לצאת ולחזור להתחלה, וזו תלות."],
  "same-recipe": [sameRecipe, "משמאל הולכים שלוש פעמים 1 ופעמיים x. מימין שלוש פעמים (2,1) ופעמיים (0,3), ומגיעים ל-(6,9).", "מספיק לדעת לאן הולך כל איבר בבסיס. את המקדמים לוקחים מהקלט ומשתמשים בהם גם בפלט."],
  "matching": [matching, "שלוש התאמות: אחת שבה לכל קלט פלט משלו, אחת שבה שני קלטים מגיעים לאותו פלט, ואחת שבה פלט נשאר בלי מקור.", "הקלטים משמאל והפלטים מימין. באיזומורפיזם אפשר לחזור מכל פלט בלי לנחש. (הנקודות הן סקיצה של הרעיון, לא מרחבים שלמים.)"],
  "undo-shift": [undoShift, "T מזיזה את (5,2) ל-(7,2) ו-S מחזירה את (7,2) ל-(5,2).", "הגובה 2 לא השתנה, ולכן אנחנו יודעים בדיוק כמה להחזיר שמאלה."],
  "coordinate-route": [coordinateRoute, "מהפולינום 2-x+3x² אפשר להפעיל L ישירות, או לעבור למקדמים (2,-1,3) ולכפול במטריצה. בשתי הדרכים מתקבל (2,4).", "את הפולינום עצמו לא כופלים במטריצה. כופלים את רשימת המקדמים שלו, ומגיעים לאותה תשובה."],
  "row-recipe": [rowRecipe, "למעלה מחליפים את שורות מטריצת היחידה ומקבלים את E. למטה כופלים את A ב-E משמאל, ושורות A מתחלפות.", "מה שעשינו ל-I כדי לקבל את E, זה מה ש-E עושה ל-A. עקבו אחרי צבעי השורות."],
  "one-answer": [oneAnswer, "מימין עמודות (1,0) ו-(1,1) שמגיעות אל (3,2) בדרך אחת. משמאל עמודות (1,2) ו-(2,4) על אותו ישר, והנקודה (3,1) מחוץ לו.", "החצים הם עמודות המטריצה. מימין אפשר להגיע לכל נקודה ובדרך אחת. משמאל שני החצים תקועים על אותו ישר."],
  "area-factor": [areaFactor, "ריבוע ששטחו 1 נמתח פי 3 לרוחב ופי 2 לגובה ונהיה מלבן של שש משבצות.", "משבצת אחת נהייתה שש. לכן הדטרמיננטה של המתיחה הזאת היא 6."],
  "one-survivor": [oneSurvivor, "מטריצה מסדר 3 שהעמודה האמצעית שלה היא 0, 5, 0. מוחקים את השורה והעמודה של 5 ונשאר המינור עם השורות (2,1) ו-(1,6). התוצאה 55.", "בעמודה האמצעית רק ה-5 לא אפס. לכן נשאר לחשב מינור אחד במקום שלושה."],
  "row-moves": [rowMoves, "ארבעה ציורים של השטח בין שתי שורות: בהתחלה 1, אחרי החלפה מינוס 1, אחרי כפל שורה ב-2 השטח 2, ואחרי הוספת שורה השטח נשאר 1.", "החצים הם שורות המטריצה והמספר הוא הדטרמיננטה. החלפה הופכת את הסימן, כפל שורה מגדיל את השטח, והוספת שורה רק מטה אותו בלי לשנות את גודלו."],
  "same-stretch": [sameStretch, "אותה מתיחה לרוחב מצוירת פעמיים. כשכיוון הרוחב ראשון בבסיס המספר 2 בעמודה הראשונה, וכשהוא שני המספר 2 בעמודה השנייה.", "הציור לא השתנה, רק סדר החצים בבסיס. לכן ה-2 עבר מקום, ושתי המטריצות דומות."],
  "same-crossing": [sameCrossing, "לפני הדירוג הישרים x+y=3 ו-2x-y=0 נחתכים ב-(1,2). אחרי הדירוג הישרים x+y=3 ו-y=2 נחתכים באותה נקודה.", "ישר אחד התחלף, אבל נקודת החיתוך לא זזה. לכן שתי המערכות שקולות, ובשנייה כבר רואים את y."],
  "through-zero": [throughZero, "מימין שני ישרים דרך הראשית שנפגשים רק בה. משמאל שתי משוואות שמתארות אותו ישר דרך הראשית.", "כל הישרים עוברים דרך האפס, ולכן תמיד יש פתרון. השאלה היא אם הם נפגשים רק שם."],
  "clock-steps": [clockSteps, "שעון עם המספרים 0 עד 4. מתחילים ב-3, עושים ארבעה צעדים ונוחתים על 2.", "ב-4 צעדים מ-3 עוברים את ה-0 ונוחתים על 2. לכן 7 ו-2 הם אותו מקום בשעון של 5."],
  "complex-address": [complexAddress, "המספר 3+2i במישור: שלושה צעדים ימינה ושניים למעלה.", "החלק הממשי אומר כמה ללכת ימינה, והחלק המדומה כמה לעלות. שניהם מספרים רגילים."],
  "mirror-image": [mirrorImage, "המספר 4+3i מעל הציר הממשי והצמוד שלו 4-3i מתחתיו, שניהם במרחק 5 מהראשית.", "הצמוד הוא תמונת המראה מתחת לציר הממשי. המרחק מהראשית, 5, הוא הערך המוחלט של שניהם."]
};

export const PICTURE_NAMES = Object.keys(PICTURES);

export function renderPicture(name) {
  if (!Object.hasOwn(PICTURES, name)) throw new Error(`Unknown infi-picture "${name}"`);
  const [draw, description, caption] = PICTURES[name];
  const { height, body } = draw();
  return `<figure class="picture" data-picture="${name}"><svg viewBox="0 0 ${WIDTH} ${height}" role="img" aria-label="${description}">${body}</svg><figcaption>${caption}</figcaption></figure>`;
}
