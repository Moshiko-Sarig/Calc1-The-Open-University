// The parts inspired by 3Blue1Brown videos add intuition. They must never
// change the book's numbering, or look like material from the book.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { before, test } from "node:test";

import { buildSite, readPayload, root } from "./helpers.mjs";

const COURSE = path.join(root, "אלגברה לינארית 1");
// Every video the notes may link to; each id was checked against YouTube.
const VIDEOS = new Set([
  "fNk_zzaMoSs", "k7RM-ot2NWY", "kYB8IZa5AuE", "XkY2DOUCWMU", "rHLEWRxRGiM", "Ip3X9LOh2dk", "uQhTuRlWMxw", "v8VSDg_WQlA",
  "LyGKycYT2v0", "eu6i7WJeinw", "BaM7OCEm3G0", "jBsC34PxzoM", "P2LTAUO1TdA", "TgKwz5Ikpc8",
  "5PcpBw5Hbwo", "EK32jo7i5LQ", "X8jsijhllIA", "-RdOwhmqP5s", "v0YEaeIClKY"
]);
const PLACES = {
  1: ["מערכות לינאריות ומטריצת המקדמים", "כמות הפתרונות", "מערכות הומוגניות", "מערכות מסדר n על n"],
  2: ["2.1", "2.5", "2.6", "2.7"],
  3: ["3.4", "3.5", "3.6", "3.7", "3.8", "3.10"],
  4: ["4.1", "4.4", "4.5", "4.6"],
  5: ["5.2", "5.3"],
  6: ["6.2", "6.5", "6.7", "6.11"],
  7: ["7.1", "7.4"],
  8: ["8.1", "8.4"],
  9: ["9.1", "9.3", "9.8"],
  10: ["10.1", "10.4", "10.6"]
};
// These notes had their video part before the opening line was agreed on.
const OLDER = ["2.5", "6.2", "6.5"];

let payload;
let notes;

before(() => {
  buildSite();
  payload = readPayload("docs/linear1");
  notes = fs.readdirSync(COURSE).filter((name) => /^פרק \d/.test(name)).flatMap((folder) =>
    fs.readdirSync(path.join(COURSE, folder)).filter((name) => name.endsWith(".md")).map((name) => ({
      chapter: Number(folder.match(/\d+/)[0]),
      name: name.slice(0, -3),
      text: fs.readFileSync(path.join(COURSE, folder, name), "utf8")
    }))
  );
});

const isPlace = (name, place) => name === place || name.startsWith(`${place}-`);
// A part runs from its heading to the next heading of the same level.
const videoParts = (text) => text.split(/^(?=## )/m).filter((part) => /^## .*מבט מהסרטון/.test(part));

test("the numbered items of the course stay in the order of the book", () => {
  const key = (number) => number.split(".").map(Number);
  const numbers = Object.keys(payload.statements);
  const sorted = [...numbers].sort((a, b) => key(a)[0] - key(b)[0] || key(a)[1] - key(b)[1] || key(a)[2] - key(b)[2]);
  assert.deepEqual(numbers, sorted);
  const first = numbers.filter((number) => number.startsWith("1."));
  assert.equal(first.length, 50);
  assert.equal(first.at(-1), "1.14.4");
});

test("each chapter has its video parts, and a gateway section that lists the videos", () => {
  for (const [chapter, places] of Object.entries(PLACES)) {
    const own = notes.filter((note) => note.chapter === Number(chapter));
    for (const place of places) {
      const note = own.find(({ name }) => isPlace(name, place));
      assert.ok(note && videoParts(note.text).length > 0, `${chapter}: ${place}`);
    }
    const gateway = own.find(({ name }) => name.startsWith("שער"));
    assert.match(gateway.text, /^## מבוא מצולם$/m, gateway.name);
  }
});

test("a video part is marked as intuition and holds no numbered item, proof or source line", () => {
  for (const { name, text } of notes) {
    for (const part of videoParts(text)) {
      const [heading] = part.split("\n");
      assert.doesNotMatch(heading, /\d+\.\d+/, name);
      assert.doesNotMatch(part, /infi-proof|^> מקור:|^#{2,4} (?:הגדרה|משפט|טענה|למה|מסקנה) \d/m, name);
      if (!OLDER.some((place) => isPlace(name, place))) assert.ok(part.includes("\n**תוספת לאינטואיציה, לא מהספר.** "), `${name}: ${heading}`);
    }
  }
});

test("the notes link only to videos that were checked", () => {
  for (const { name, text } of notes) {
    for (const [, id] of text.matchAll(/youtube\.com\/watch\?v=([\w-]+)/g)) assert.ok(VIDEOS.has(id), `${name}: ${id}`);
  }
});

test("the four demos of the video parts are on their pages", () => {
  const where = { "landing-target": "כמות הפתרונות", "compose-maps": "3.4", "cramer-areas": "4.6", "residue-spiral": "5.3" };
  for (const [demo, place] of Object.entries(where)) {
    const { text, name } = notes.find((note) => isPlace(note.name, place));
    assert.ok(text.includes(`<!-- infi-demo: ${demo} -->`), name);
  }
});
