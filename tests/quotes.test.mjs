import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const docs = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "docs");

test("the site uses high quotes on both sides (״) and a plain hyphen", () => {
  for (const file of fs.readdirSync(docs, { recursive: true })) {
    if (!/\.(?:js|json|html)$/.test(file)) continue;
    const found = fs.readFileSync(path.join(docs, file), "utf8").match(/.{0,30}[„‚”“\u05be].{0,30}/);
    assert.ok(!found, `${file}: ${found?.[0]}`);
  }
});
