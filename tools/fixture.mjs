import { sample, parse, analyze } from "../src/engine.mjs";
import { workbook } from "../src/book.mjs";
import { writeFileSync, copyFileSync } from "node:fs";
const d = analyze(parse(sample()));
const verification = {
  movements: d.summary.map(({ detail, nrr, churnRate, ...rest }) => rest),
  cohorts: d.cohorts.flatMap((c) =>
    c.cells.filter((x) => x.count).map((x) => [c.m, x.date, x.active, x.count]),
  ),
};
writeFileSync("docs/samples/Subscriptions.csv", sample());
writeFileSync("docs/samples/checks.json", JSON.stringify(verification, null, 2) + "\n");
copyFileSync("tools/check.sql", "docs/samples/check.sql");
writeFileSync("docs/samples/Renewmap.xlsx", workbook(d));
