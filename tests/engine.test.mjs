import { test } from "node:test";
import assert from "node:assert/strict";
import { sample, analyze, parse, moveNames } from "../src/engine.mjs";
import { workbook } from "../src/book.mjs";
import { unzipSync, strFromU8 } from "fflate";
const data = analyze(parse(sample())),
  head = "account,month,mrr_usd\n";
test("August reconciles down to the cent", () => {
  const r = data.summary[7];
  assert.equal(r.start, 1271600);
  assert.equal(r.end, 1224900);
  assert.equal(r.lost, 22);
  assert.equal(r.churn, -224800);
  assert.equal(r.detail.filter((a) => a.k === "return").length, 3);
  assert.equal(r.nrr, (12249 - 1154 - 237) / 12716);
  assert.equal(data.records, 1029);
  assert.equal(data.accounts.length, 187);
  assert.deepEqual(data.cohorts[3].cells.at(-1), {
    date: "2026-09",
    age: 5,
    i: 3,
    active: 9,
    count: 20,
    rate: 0.45,
  });
});
test("All bridges and cohort cells match active counts", () => {
  for (const [j, m] of data.summary.entries()) {
    assert.equal(m.end, m.start + moveNames.reduce((v, k) => v + m[k], 0));
    assert.equal(
      data.cohorts.reduce((n, c, i) => n + (c.cells[j - i]?.active || 0), 0),
      m.active,
    );
  }
});
test("An explicit zero and a later return stay in the same cohort", () => {
  const d = analyze(
    parse(head + 'A,2025-12,19.07\n"A","2026-01",0\nA,2026-02,2.06\nB,2026-02,5'),
  );
  assert.equal(d.summary[1].churn, -1907);
  assert.equal(d.summary[2].return, 206);
  assert.equal(d.summary[2].new, 500);
  assert.equal(d.summary[2].nrr, null);
  assert.equal(d.cohorts[0].cells[2].rate, 1);
});
test("Missing observations, invalid prices and duplicate keys stop the import", () => {
  for (let body of [
    "A,2026-01,9\nA,2026-03,2",
    "A,2026-01,1\nB,2026-02,30",
    "A,2026-01,1\nA,2026-01,2",
    "A,2026-01,1\nA,2026-02,-1",
    "A,2026-01,0\nA,2026-02,0",
    "A,2026-01,0\nA,2026-02,0.001",
    "A,2026-01,1\nA,2026-13,2",
  ])
    assert.throws(() => parse(head + body));
});
test("Export includes formulas and an independent account sum", () => {
  const f = unzipSync(workbook(data));
  assert.equal(Object.keys(f).length, 9);
  const s = strFromU8(f["xl/worksheets/sheet1.xml"]);
  assert.ok(s.includes("SUMIFS(Events!"));
  assert.ok(s.includes("ROUND(H9-I9,2)"));
  assert.ok(s.includes("SUM(Accounts!J2:J188)"));
});
