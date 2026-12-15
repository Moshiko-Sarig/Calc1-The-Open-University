import assert from "node:assert/strict";
import { before, test } from "node:test";
import { buildSite, readPayload } from "./helpers.mjs";

let payload, group, pages;

before(() => {
  buildSite();
  payload = readPayload("docs/linear1");
  group = payload.navGroups.find((item) => item.number === 8);
  pages = group.pageIds.map((id) => payload.pages.find((page) => page.id === id));
});

test("chapter 8 links the gateway, seven sections and recipes in volume B", () => {
  assert.equal(group.subtitle, "בסיסים ותורת הממד");
  assert.equal(group.volume, "כרך ב");
  assert.equal(pages.length, 9);
  assert.equal(pages[0].id, group.gatewayId);
  assert.equal(pages.at(-1).title, "מתכוני עבודה - פרק 8");
  for (const [i, page] of pages.entries()) {
    assert.match(page.html, /callout-source.*?כרך ב/s);
    if (i) assert.ok(pages[0].links.includes(page.id), page.title);
    if (i > 0 && i < 8) assert.ok(page.title.startsWith(`8.${i} `), page.title);
    for (const [, id, anchor] of page.html.matchAll(/href="#\/page\/([^/"]+)\/([^"]+)"/g)) {
      const target = payload.pages.find((item) => item.id === id);
      assert.ok(target.html.includes(`id="${decodeURIComponent(anchor)}"`), anchor);
    }
  }
});

test("chapter 8 indexes each item in book order and pairs every result with a proof", () => {
  const numbers = [3, 6, 7, 12, 4, 2, 1].flatMap((count, i) =>
    Array.from({ length: count }, (_, n) => `8.${i + 1}.${n + 1}`)
  );
  assert.deepEqual(Object.keys(payload.statements).filter((key) => key.startsWith("8.")), numbers);
  for (const number of numbers) {
    const statement = payload.statements[number];
    const page = pages[Number(number.split(".")[1])];
    assert.equal(statement.pageId, page.id, number);
    if (statement.kind !== "הגדרה") assert.ok(page.html.includes(`data-proof="${number}"`), number);
  }
});

test("chapter 8 provides guided demos, plain explanations, self-checks and review cards", () => {
  assert.match(pages[0].html, /data-demo="dependence"/);
  assert.match(pages[4].html, /data-demo="basis-coordinates"/);
  for (const { html, title } of pages.slice(1, 8)) {
    assert.ok(html.match(/callout-simple/g)?.length >= 2, title);
    assert.equal(html.match(/callout-plan/g)?.length, html.match(/data-proof=/g)?.length, title);
    const [, quiz] = html.split('id="כרטיס-דיוק"');
    assert.match(quiz, /בדיקה עצמית/);
    assert.ok(quiz.match(/callout-solution/g)?.length >= 4, title);
  }
  assert.ok(payload.flashcards.filter((card) => card.unit === group.id).length >= 35);
});
