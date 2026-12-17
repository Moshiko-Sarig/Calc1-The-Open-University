import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { PICTURE_NAMES, renderPicture } from "../tools/lib/pictures.mjs";

const vault = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "אלגברה לינארית 1");
const PLACES = {
  "2.5": "combination-walk", "2.6": "dependent-arrow", "2.7": "two-bases", "3.2": "row-column",
  "3.4": "row-meets-column", "3.6": "square-family", "3.8": "there-and-back", "4.4": "zero-area",
  "7.3": "scaled-lines", "7.6": "union-or-sum", "8.2": "missing-or-extra", "8.5": "rank-count",
  "9.1": "two-routes", "9.3": "kernel-lines",
  "7.5": "span-line", "8.3": "same-size", "9.4": "same-recipe", "9.5": "matching", "9.9": "undo-shift",
  "10.2": "coordinate-route",
  "3.9": "row-recipe", "3.10": "one-answer", "4.1": "area-factor", "4.2": "one-survivor", "4.3": "row-moves",
  "10.7": "same-stretch",
  "שקילות ופעולות אלמנטריות": "same-crossing", "מערכות הומוגניות": "through-zero",
  "5.2": "clock-steps", "6.3": "complex-address", "6.4": "mirror-image"
};

test("every picture is placed once, in the section it explains", () => {
  const notes = fs.readdirSync(vault, { recursive: true }).filter((file) => file.endsWith(".md"));
  const placed = {};
  for (const file of notes) {
    for (const [, name] of fs.readFileSync(path.join(vault, file), "utf8").matchAll(/<!-- infi-picture: ([\w-]+) -->/g)) {
      const number = path.basename(file).match(/^\d+\.\d+/)?.[0] || path.basename(file, ".md").normalize("NFC");
      assert.ok(!placed[number], `${number} has one picture`);
      placed[number] = name;
    }
  }
  assert.deepEqual(placed, PLACES);
  assert.deepEqual([...PICTURE_NAMES].sort(), Object.values(PLACES).sort());
});

test("pictures are readable without seeing them and draw valid numbers", () => {
  for (const name of PICTURE_NAMES) {
    const html = renderPicture(name);
    assert.match(html, /role="img" aria-label="[^"]{20,}"/, name);
    assert.match(html, /<figcaption>.{20,}<\/figcaption>/, name);
    assert.doesNotMatch(html, /NaN|undefined|Infinity/, name);
  }
});

test("an unknown picture stops the build", () => {
  assert.throws(() => renderPicture("no-such-picture"), /Unknown infi-picture/);
});
