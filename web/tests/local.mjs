import { test } from "node:test";
import assert from "node:assert/strict";
import { readCSV, aggregate } from "../app/local.ts";
const csv = (s) => readCSV("example.csv", new TextEncoder().encode(s).buffer);
test("UTF-8, quotes and signed amounts", () => {
  const d = csv('City,Sales\n"תל, אביב",5\nפריז,10\nפריז,-2');
  assert.deepEqual(d.numeric, [1]);
  assert.deepEqual(aggregate(d, 0, 1), {
    sorted: [
      ["פריז", 8],
      ["תל, אביב", 5],
    ],
    total: 13,
  });
  assert.equal(aggregate(d, 0, -1).total, 3);
});
test("empty amount disables summation", () =>
  assert.deepEqual(csv("A,B\nx,2\ny,").numeric, []));
test("reject invalid input", () => {
  for (const s of [
    "a,a\n1,2",
    "a,b\nx",
    "a,b",
    'a,b\n"bad',
    "a,b\n" + "x,y\n".repeat(20001),
  ])
    assert.throws(() => csv(s));
  assert.throws(() => readCSV("big", new ArrayBuffer(2000001)));
});
