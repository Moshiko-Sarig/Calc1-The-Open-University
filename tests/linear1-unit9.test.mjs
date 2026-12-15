import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { before, test } from "node:test";
import { buildSite, readPayload, root } from "./helpers.mjs";

let course, group, pages;
before(() => {
  buildSite();
  course = readPayload("docs/linear1");
  group = course.navGroups.find((item) => item.number === 9);
  pages = group.pageIds.map((id) => course.pages.find((page) => page.id === id));
});

test("linear maps open volume C with a gateway, nine sections, recipes and review cards", () => {
  assert.equal(group.subtitle, "העתקות לינאריות");
  assert.equal(group.volume, "כרך ג");
  assert.equal(group.gatewayId, pages[0].id);
  assert.equal(pages.length, 11);
  assert.equal(pages.at(-1).title, "מתכוני עבודה - פרק 9");
  for (const [i, page] of pages.entries()) {
    if (i) assert.ok(pages[0].links.includes(page.id), page.title);
    assert.match(page.html, /callout-source.*?כרך ג/s);
    for (const [, id, slug] of page.html.matchAll(/href="#\/page\/([^/"]+)\/([^"]+)"/g)) {
      const linked = course.pages.find((item) => item.id === id);
      assert.ok(linked?.html.includes(`id="${decodeURIComponent(slug)}"`), decodeURIComponent(slug));
    }
  }
  assert.ok(course.flashcards.filter((card) => card.unit === group.id).length >= 39);
});

test("chapter 9 follows the book and attaches each proof to its own result", () => {
  // 9.2 is a collection of examples and questions, without numbered results.
  const counts = [4, 0, 7, 2, 9, 2, 6, 3, 3];
  const numbers = counts.flatMap((count, i) =>
    Array.from({ length: count }, (_, n) => `9.${i + 1}.${n + 1}`));
  assert.deepEqual(Object.keys(course.statements).filter((n) => n.startsWith("9.")), numbers);
  for (const [i, { title, id, html }] of pages.slice(1, -1).entries()) {
    assert.ok(title.startsWith(`9.${i + 1} `), title);
    const items = numbers.filter((n) => course.statements[n].pageId === id);
    assert.equal(items.length, counts[i], title);
    const results = items.filter((n) => course.statements[n].kind !== "הגדרה");
    assert.deepEqual(Array.from(html.matchAll(/data-proof="([^"]+)"/g), (m) => m[1]), results);
    assert.equal(html.match(/callout-plan/g)?.length ?? 0, results.length);
    assert.ok(html.match(/callout-simple/g)?.length >= 2, title);
    const [, quiz] = html.split('id="כרטיס-דיוק"');
    assert.match(quiz, /בדיקה עצמית/);
    assert.ok(quiz.match(/callout-solution/g)?.length >= 4, title);
  }
});

test("the three spatial lessons are reachable from their notes and the gallery", () => {
  const asset = (name) => fs.readFileSync(path.join(root, "docs/linear1/assets", name), "utf8");
  const gallery = asset("app.js");
  const demos = asset("demos.js");
  for (const [section, name] of [["7.7", "direct-split"], ["8.6", "solution-line"], ["9.6", "kernel-image"]]) {
    const page = course.pages.find((p) => p.title.startsWith(section + " "));
    assert.ok(page.html.includes(`data-demo="${name}"`), name);
    assert.ok(gallery.includes(`name: "${name}"`), name);
    assert.ok(demos.includes(`DEMOS["${name}"]`), name);
  }
  assert.match(pages[0].html, /data-demo="kernel-image"/);
});
