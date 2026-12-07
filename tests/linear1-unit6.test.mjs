import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { before, test } from "node:test";

import { buildSite, readPayload, root } from "./helpers.mjs";

const CHAPTER = path.join(root, "אלגברה לינארית 1", "פרק 6 - שדה המספרים המרוכבים");
// Every numbered item in chapter 6 of the book, in book order.
const STATEMENTS = [
  "6.1.1", "6.1.2", "6.1.3", "6.1.4", "6.1.5", "6.1.6", "6.1.7",
  "6.2.1", "6.2.2", "6.2.3",
  "6.3.1",
  "6.4.1", "6.4.2", "6.4.3", "6.4.4", "6.4.5", "6.4.6",
  "6.7.1", "6.7.2", "6.7.3", "6.7.4", "6.7.5", "6.7.6", "6.7.7", "6.7.8", "6.7.9", "6.7.10", "6.7.11", "6.7.12", "6.7.13", "6.7.14",
  "6.8.1", "6.8.2", "6.8.3", "6.8.4",
  "6.9.1", "6.9.2", "6.9.3", "6.9.4", "6.9.5", "6.9.6", "6.9.7", "6.9.8",
  "6.10.1", "6.10.2", "6.10.3",
  "6.11.1", "6.11.2", "6.11.3", "6.11.4", "6.11.5"
];
const SECTIONS = ["6.1", "6.2", "6.3", "6.4", "6.5", "6.6", "6.7", "6.8", "6.9", "6.10", "6.11"];

let payload;
let notes;
const note = (prefix) => notes.find(([name]) => name.startsWith(prefix))[1];
const section = (number) => notes.find(([name]) => name.startsWith(`${number}-`))[1];
const count = (text, pattern) => (text.match(pattern) || []).length;

before(() => {
  buildSite();
  payload = readPayload("docs/linear1");
  notes = fs
    .readdirSync(CHAPTER)
    .filter((name) => name.endsWith(".md"))
    .map((name) => [name, fs.readFileSync(path.join(CHAPTER, name), "utf8")]);
});

test("every numbered item of chapter 6 is indexed, in book order", () => {
  for (const number of STATEMENTS) assert.ok(payload.statements[number], number);
  const indexed = Object.keys(payload.statements).filter((number) => number.startsWith("6."));
  assert.deepEqual(indexed, STATEMENTS);
});

test("chapter 6 is its own group in volume B, gateway first and the recipes last", () => {
  const group = payload.navGroups.find((item) => item.number === 6);
  assert.equal(group.subtitle, "שדה המספרים המרוכבים");
  const titles = group.pageIds.map((id) => path.basename(payload.pages.find((page) => page.id === id).path, ".md"));
  assert.equal(titles[0], "שער-פרק-6");
  assert.equal(titles.at(-1), "מתכוני-עבודה-פרק-6");
  assert.deepEqual(titles.slice(1, -1).map((title) => title.split("-")[0]), SECTIONS);
});

test("each note cites volume B once, at the top", () => {
  for (const [name, text] of notes) {
    const lines = text.match(/^> מקור:.*$/gm) || [];
    assert.equal(lines.length, 1, name);
    assert.match(lines[0], /כרך ב/, name);
  }
});

test("every section note explains simply and ends with a worked self-check", () => {
  for (const number of SECTIONS) {
    const text = section(number);
    assert.ok(count(text, /^> \[!simple\]- /gm) >= 2, number);
    assert.match(text, /^## כרטיס דיוק/m, number);
    assert.ok(count(text, /^> \[!solution\]- /gm) >= 4, number);
  }
});

test("every marked proof has a plan, and no box sits inside a proof", () => {
  for (const [name, text] of notes) {
    assert.equal(count(text, /^> \[!plan\]/gm), count(text, /<!-- infi-proof:/g), name);
    for (const [, body] of text.matchAll(/<!-- infi-proof: [^>]+-->([\s\S]*?)<!-- \/infi-proof -->/g)) {
      assert.doesNotMatch(body, /^> /m, name);
    }
  }
});

test("the chapter has no bare bar inside a table, where it would split the cell", () => {
  for (const [name, text] of notes) {
    for (const [row] of text.matchAll(/^(?:> )?\|.*\|$/gm)) {
      for (const [math] of row.matchAll(/\$[^$\n]+\$/g)) assert.doesNotMatch(math, /\|/, `${name}: ${math}`);
    }
  }
});

test("the gateway links three useful results and shows multiplication as a turn", () => {
  const group = payload.navGroups.find((item) => item.number === 6);
  const gateway = payload.pages.find((page) => page.id === group.gatewayId);
  assert.match(gateway.html, /שלושה משפטים שכדאי להכיר/);
  assert.match(gateway.html, /data-demo="complex-multiply"/);
  for (const number of ["6.4.4", "6.8.2", "6.9.8"]) {
    assert.ok(gateway.links.includes(payload.statements[number].pageId), number);
  }
});

test("the introduction from the video links to it, and the roots have a picture", () => {
  for (const number of ["6.2", "6.5"]) {
    assert.match(section(number), /מבט מהסרטון/, number);
    assert.match(section(number), /youtube\.com\/watch\?v=kYB8IZa5AuE/, number);
    assert.match(section(number), /<!-- infi-demo: complex-multiply -->/, number);
  }
  assert.match(section("6.6"), /<!-- infi-demo: complex-roots -->/);
});

test("chapter 6 has its own flashcards", () => {
  const cards = payload.flashcards.filter((card) => card.unit === "unit-6");
  assert.ok(cards.length >= 30, String(cards.length));
});

test("the optional parts say so", () => {
  for (const number of ["6.1", "6.2", "6.10"]) assert.match(section(number), /חומר רשות/, number);
});

test("the recipes note has six recipes, the common mistakes and a self-check", () => {
  const text = note("מתכוני");
  assert.equal(count(text, /^## מתכון /gm), 6);
  assert.match(text, /^## טעויות נפוצות/m);
  assert.match(text, /^## כרטיס דיוק/m);
  assert.ok(count(text, /^> \[!solution\]- /gm) >= 5);
});

test("the gateway shows what each note answers, with pages", () => {
  const text = note("שער");
  assert.match(text, /^## מה שואל כל פתק/m);
  assert.match(text, /\| \[\[6\.11-הנגזרת\]\] \|.*עמ׳ 118–121/);
  for (const number of SECTIONS) assert.ok(text.includes(`[[${number}-`), number);
});

test("the course map lists chapter 6 under volume B", () => {
  const map = fs.readFileSync(path.join(root, "אלגברה לינארית 1", "אלגברה לינארית 1 - מפת הקורס.md"), "utf8");
  assert.match(map, /## כרך ב[\s\S]*### פרק 6: שדה המספרים המרוכבים/);
  assert.match(map, /\[\[מתכוני-עבודה-פרק-6\]\]/);
});
