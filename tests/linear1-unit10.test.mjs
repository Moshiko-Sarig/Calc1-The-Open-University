import assert from "node:assert/strict";
import { before, test } from "node:test";
import { buildSite, readPayload } from "./helpers.mjs";

let course, group, pages;
before(() => {
  buildSite();
  course = readPayload("docs/linear1");
  group = course.navGroups.find((g) => g.number === 10);
  pages = group.pageIds.map((id) => course.pages.find((page) => page.id === id));
});

test("chapter 10 follows chapter 9 in volume C and links to its lessons and recipes", () => {
  assert.equal(course.navGroups.at(course.navGroups.indexOf(group) - 1).number, 9);
  assert.equal(group.volume, "כרך ג");
  assert.equal(group.subtitle, "ייצוג העתקות באמצעות מטריצות");
  assert.equal(group.gatewayId, pages[0].id);
  assert.equal(pages.length, 9);
  assert.equal(pages.at(-1).title, "מתכוני עבודה - פרק 10");
  for (const [i, page] of pages.entries()) {
    if (i) assert.ok(pages[0].links.includes(page.id), page.title);
    assert.match(page.html, /callout-source.*?כרך ג/s);
    for (const [, id, slug] of page.html.matchAll(/href="#\/page\/([^/"]+)\/([^"]+)"/g)) {
      const linked = course.pages.find((item) => item.id === id);
      assert.ok(linked?.html.includes(`id="${decodeURIComponent(slug)}"`), decodeURIComponent(slug));
    }
  }
  assert.ok(course.flashcards.filter((card) => card.unit === group.id).length >= 32);
});

test("chapter 10 indexes each result in its section with the corresponding proof", () => {
  const numbers = [5, 1, 2, 1, 2, 1, 7].map((count, i) =>
    Array.from({ length: count }, (_, j) => `10.${i + 1}.${j + 1}`));
  assert.deepEqual(Object.keys(course.statements).filter((s) => s.startsWith("10.")), numbers.flat());
  for (const [i, items] of numbers.entries()) {
    const page = pages[i + 1];
    assert.ok(page.title.startsWith(`10.${i + 1} `), page.title);
    for (const n of items) assert.equal(course.statements[n].pageId, page.id, n);
    const results = items.filter((n) => course.statements[n].kind !== "הגדרה");
    assert.deepEqual(Array.from(page.html.matchAll(/data-proof="([^"]+)"/g), (m) => m[1]), results);
    assert.equal(page.html.match(/callout-plan/g)?.length, results.length);
    assert.ok(page.html.match(/callout-simple/g)?.length >= 2, page.title);
    const [, quiz] = page.html.split('id="כרטיס-דיוק"');
    assert.match(quiz, /בדיקה עצמית/);
    assert.ok(quiz.match(/callout-solution/g)?.length >= 4, page.title);
  }
});

test("the chapter 10 spatial demos are on the matching lessons", () => {
  assert.match(pages[0].html, /data-demo="matrix-columns"/);
  assert.match(pages[1].html, /data-demo="matrix-columns"/);
  assert.match(pages[4].html, /data-demo="matrix-order"/);
  assert.match(pages[6].html, /data-demo="basis-change"/);
});
