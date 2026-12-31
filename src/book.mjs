import { zipSync, strToU8 } from "fflate";
import { moveNames } from "./engine.mjs";

const enc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const letter = (n) => String.fromCharCode(65 + n);
const num = (value, style = 0, f = null) => ({ value, style, f });
const dollars = (c, f) => num(c / 100, 2, f);
const ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const pkg = "http://schemas.openxmlformats.org/package/2006/relationships";
const types = "application/vnd.openxmlformats-officedocument.spreadsheetml.";
const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const style = `<styleSheet xmlns="${ns}"><numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;$&quot;#,##0.00;[Red](&quot;$&quot;#,##0.00);&quot;–&quot;"/></numFmts>
<fonts count="2"><font><sz val="11"/><color rgb="FF1B3044"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF113F59"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFill="1" applyFont="1"/>
<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="10" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
function worksheet(rows) {
  const line = (r, i) =>
    `<row r="${i + 1}" ht="${i ? 20 : 27}" customHeight="1">${r
      .map((entry, j) => {
        if (entry == null) return "";
        const id = letter(j) + (i + 1);
        if (typeof entry === "string")
          return `<c r="${id}" s="${i ? 0 : 1}" t="inlineStr"><is><t>${enc(entry)}</t></is></c>`;
        const { style, value, f } = entry;
        return `<c r="${id}" s="${style}">${f ? "<f>" + enc(f) + "</f>" : ""}<v>${value}</v></c>`;
      })
      .join("")}</row>`;
  const n = rows[0].length;
  return `<worksheet xmlns="${ns}"><sheetViews><sheetView workbookViewId="0"><pane xSplit="1" ySplit="1" topLeftCell="B2" activePane="bottomRight" state="frozen"/></sheetView></sheetViews>
 <cols><col min="1" max="1" width="22" customWidth="1"/><col min="2" max="${n}" width="18" customWidth="1"/></cols>
 <sheetData>${rows.map(line).join("")}</sheetData>
 <autoFilter ref="A1:${letter(n - 1)}${rows.length}"/></worksheet>`;
}
export function workbook(d) {
  const events = [["Month", "Account", "Prior", "Current", "Change", "Category", "First paid"]];
  const accounts = [["Account", "First paid", ...d.months]];
  const retention = [["Cohort", "Accounts", ...d.months.map((_, i) => "M" + i)]];
  const movements = [
    [
      "Month",
      "Opening",
      "New",
      "Expansion",
      "Reactivated",
      "Contraction",
      "Churn",
      "Closing",
      "Account sum",
      "Difference",
      "Net retention",
      "Logo churn",
      "Active",
      "Exited",
      "At start",
    ],
  ];
  for (const a of d.accounts)
    accounts.push([a.id, d.months[a.first], ...a.values.map((v) => dollars(v))]);
  for (const r of d.summary)
    for (const v of r.detail) {
      const n = events.length + 1;
      events.push([
        r.m,
        v.id,
        dollars(v.prior),
        dollars(v.current),
        dollars(v.delta, `ROUND(D${n}-C${n},2)`),
        v.k,
        v.joined,
      ]);
    }
  const n = accounts.length,
    ne = events.length;
  for (let i = 0; i < d.months.length; i++) {
    const j = i + 2,
      s = d.summary[i],
      c = d.cohorts[i],
      col = letter(i + 2);
    retention.push([
      c.m,
      num(c.group.length, 0, `COUNTIF(Accounts!$B$2:$B$${n},A${j})`),
      ...c.cells.map((x) => {
        if (x.rate === null) return null;
        const ch = letter(i + x.age + 2);
        return num(
          x.rate,
          3,
          `COUNTIFS(Accounts!$B$2:$B$${n},$A${j},Accounts!${ch}$2:${ch}$${n},">0")/$B${j}`,
        );
      }),
    ]);
    const sums = moveNames.map((k) =>
      dollars(
        s[k],
        `SUMIFS(Events!$E$2:$E$${ne},Events!$A$2:$A$${ne},$A${j},Events!$F$2:$F$${ne},"${k}")`,
      ),
    );
    movements.push([
      s.m,
      dollars(s.start, i ? "H" + (j - 1) : null),
      ...sums,
      dollars(s.end, `ROUND(SUM(B${j}:G${j}),2)`),
      dollars(s.end, `SUM(Accounts!${col}2:${col}${n})`),
      dollars(0, `ROUND(H${j}-I${j},2)`),
      s.nrr === null ? null : num(s.nrr, 3, `(H${j}-C${j}-E${j})/B${j}`),
      s.churnRate === null ? null : num(s.churnRate, 3, `N${j}/O${j}`),
      num(s.active, 0, `COUNTIF(Accounts!${col}2:${col}${n},">0")`),
      num(s.lost, 0, `COUNTIFS(Events!$A$2:$A$${ne},$A${j},Events!$F$2:$F$${ne},"churn")`),
      num(s.base, 0, i ? "M" + (j - 1) : null),
    ]);
  }
  const sheets = {
    Movements: movements,
    Retention: retention,
    Accounts: accounts,
    Events: events,
  };
  const names = Object.keys(sheets),
    assets = {};
  const save = (k, body) => (assets[k] = strToU8(xml + body));
  save(
    "[Content_Types].xml",
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${types}sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${types}styles+xml"/>${names.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${types}worksheet+xml"/>`).join("")}</Types>`,
  );
  save(
    "_rels/.rels",
    `<Relationships xmlns="${pkg}"><Relationship Id="rId1" Target="xl/workbook.xml" Type="${rel}/officeDocument"/></Relationships>`,
  );
  save(
    "xl/workbook.xml",
    `<workbook xmlns="${ns}" xmlns:r="${rel}"><sheets>${names.map((name, i) => `<sheet name="${name}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`,
  );
  save(
    "xl/_rels/workbook.xml.rels",
    `<Relationships xmlns="${pkg}">${names.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${rel}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId5" Type="${rel}/styles" Target="styles.xml"/></Relationships>`,
  );
  save("xl/styles.xml", style);
  names.forEach((name, i) =>
    save("xl/worksheets/sheet" + (i + 1) + ".xml", worksheet(sheets[name])),
  );
  return zipSync(assets, { level: 5, mtime: new Date(2026, 11, 30) });
}
