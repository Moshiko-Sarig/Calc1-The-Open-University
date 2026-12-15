import assert from "node:assert/strict";
import { before, test } from "node:test";
import { buildSite, readPayload } from "./helpers.mjs";

let payload;
let group;
let pages;

before(() => {
  buildSite();
  payload = readPayload("docs/linear1");
  group = payload.navGroups.find((item) => item.number === 7);
  pages = group.pageIds.map((id) => payload.pages.find((page) => page.id === id));
});

test("chapter 7 follows volume B from the gateway through the optional section and recipes", () => {
  assert.equal(group.subtitle, "מרחבים לינאריים");
  assert.equal(group.volume, "כרך ב");
  assert.equal(pages[0].id, group.gatewayId);
  assert.equal(pages.length, 10);
  for (const [index, page] of pages.entries()) {
    assert.match(page.html, /callout-source.*?כרך ב/s);
    if (index > 0) assert.ok(pages[0].links.includes(page.id), page.title);
    if (index > 0 && index <= 8) assert.ok(page.title.startsWith(`7.${index} `), page.title);
  }
  assert.match(pages[8].html, /חומר רשות/);
  assert.equal(pages[9].title, "מתכוני עבודה - פרק 7");
  assert.match(pages[0].html, /data-demo="vector-sum"/);
  assert.match(pages[4].html, /data-demo="reach-target"/);
});

test("each numbered item is indexed in its own section with a plan and proof for each result", () => {
  // The alternate formulations of 7.3.2 and 7.5.2 share their base number.
  const counts = [1, 5, 3, 1, 4, 5, 6, 6];
  const expected = counts.flatMap((count, index) =>
    Array.from({ length: count }, (_, n) => `7.${index + 1}.${n + 1}`)
  );
  assert.deepEqual(Object.keys(payload.statements).filter((key) => key.startsWith("7.")), expected);
  for (const number of expected) {
    const statement = payload.statements[number];
    const page = pages[Number(number.split(".")[1])];
    assert.equal(statement.pageId, page.id, number);
    if (statement.kind !== "הגדרה") assert.ok(page.html.includes(`data-proof="${number}"`), number);
  }
});

test("chapter 7 includes explanations, worked self-checks and its own review cards", () => {
  for (const page of pages.slice(1, 9)) {
    assert.ok(page.html.match(/callout-simple/g)?.length >= 2, page.title);
    assert.equal(page.html.match(/callout-plan/g)?.length, page.html.match(/data-proof=/g)?.length, page.title);
    const [, selfCheck] = page.html.split('id="כרטיס-דיוק"');
    assert.match(selfCheck, /בדיקה עצמית/);
    assert.ok(selfCheck.match(/callout-solution/g)?.length >= 4, page.title);
  }
  assert.ok(payload.flashcards.filter((card) => card.unit === group.id).length >= 30);
});
