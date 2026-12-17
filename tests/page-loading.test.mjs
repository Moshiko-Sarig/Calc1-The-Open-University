import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { before, test } from "node:test";

import { buildSite, readPayload, root } from "./helpers.mjs";

before(buildSite);

const run = (file) => {
  const context = { window: {} };
  vm.runInNewContext(fs.readFileSync(file, "utf8"), context);
  return context.window;
};

for (const course of ["infi", "linear1"]) {
  const assets = path.join(root, "docs", course, "assets");

  test(`${course}: the first load leaves page bodies and search text out, and nothing is lost`, () => {
    const full = readPayload(`docs/${course}`);
    const lite = run(path.join(assets, "content-lite.js")).COURSE_DATA;
    const search = run(path.join(assets, "search.js")).COURSE_SEARCH;
    assert.equal(lite.pages.length, full.pages.length);
    assert.ok(lite.searchVersion);
    for (const [i, page] of full.pages.entries()) {
      const { html, searchText, htmlVersion } = lite.pages[i];
      assert.equal(html, undefined);
      assert.equal(searchText, undefined);
      assert.match(htmlVersion, /^[0-9a-f]{10}$/);
      assert.equal(run(path.join(assets, "pages", `${page.id}.js`)).COURSE_PAGES[page.id], page.html);
      assert.equal(search[page.id], page.searchText);
    }
    assert.ok(fs.statSync(path.join(assets, "content-lite.js")).size < fs.statSync(path.join(assets, "content-fast.js")).size / 3);
  });

  test(`${course}: every local script and style address carries its version`, () => {
    const html = fs.readFileSync(path.join(root, "docs", course, "index.html"), "utf8");
    assert.match(html, /content-lite\.js\?v=/);
    assert.doesNotMatch(html, /"\.\/assets\/[\w-]+\.(?:js|css)"/);
  });
}
