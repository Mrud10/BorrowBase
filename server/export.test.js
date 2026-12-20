import test from "node:test";
import assert from "node:assert/strict";
import { inventoryCsv } from "../src/inventory.js";

test("inventory export quotes fields, escapes formulas and preserves Unicode", () => {
  const csv = inventoryCsv([
    {
      assetId: "=2+1",
      name: 'Screen, 14" — 新',
      category: "@audio",
      condition: "Good",
      busy: true,
    },
  ]);
  assert.equal(
    csv.split("\r\n")[1],
    `"'=2+1","Screen, 14"" — 新","'@audio","Good","On loan"`,
  );
});
