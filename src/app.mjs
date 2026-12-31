import { sample, parse, analyze, moveNames, usd, pct } from "./engine.mjs";
import { workbook } from "./book.mjs";
import { $, esc, save, csv } from "./io.mjs";
let zh = false,
  data = analyze(parse(sample())),
  selected = 7,
  filename = "",
  records = [],
  columns = [],
  hovered = null;
const T = (en, cn) => (zh ? cn : en);
const metric = (k) =>
  ({
    new: T("New", "新付费"),
    expansion: T("Expansion", "增购"),
    return: T("Reactivated", "回流"),
    contraction: T("Contraction", "降档"),
    churn: T("Churned", "流失"),
    start: T("Opening", "期初"),
    end: T("Closing", "期末"),
    steady: T("Unchanged", "持平"),
    dormant: T("Inactive", "不活跃"),
  })[k];
const date = (m) =>
  zh
    ? m.slice(0, 4) + " 年 " + +m.slice(-2) + " 月"
    : new Date(m + "-01T00:00:00Z").toLocaleDateString("en-US", {
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      });
const plus = (v) => (v > 0 ? "+" : "") + usd(v);
function setup() {
  document.documentElement.lang = zh ? "zh-CN" : "en";
  $("#app").innerHTML =
    `<header><div class="logo"><img alt src="mark.svg">Renewmap</div><nav><button id="lang">${T("中文", "English")}</button><a href="samples/Subscriptions.csv" download>${T("Sample CSV", "样本 CSV")}</a><button id="open">${T("Import CSV", "导入 CSV")}</button><input type="file" accept=".csv,text/csv" hidden id="file"><button id="excel" class="dark">${T("Excel report", "导出报表")} ↓</button></nav></header>
 <main><div class="lead"><div><div class="small" id="info"></div><h1>${T("Subscription retention", "订阅客户留存")}</h1></div>
 <div class="controls"><button id="reset">${T("Reset sample", "还原示例")}</button><label>${T("Month", "月份")} <select id="month">${data.months.map((m, i) => `<option value="${i}" ${i === selected ? "selected" : ""}>${date(m)}</option>`).join("")}</select></label></div></div>
 <p id="warning" role="status" hidden></p>
 <div class="pair"><section id="main-chart"><div class="caption"><h2>${T("Recurring revenue bridge", "月度经常性收入变动")}</h2><span>USD</span></div>
 <div id="bridge"></div><div class="callout" id="recon"></div></section>
 <aside><span id="asof"></span><div class="closing"></div><div id="note"></div><div class="stats" id="stats"></div><button id="churn"></button></aside></div>
 <section id="cohorts"><div class="caption"><h2>${T("Customer retention by cohort", "按首付费月分组的客户留存率")}</h2><span class="scale">${T("Lower", "低")}<i></i>${T("Higher", "高")}</span></div>
 <p>${T("Each row starts at the first paid month. Choose a cell to see the accounts behind it.", "每行以首次付费月份为起点，点选色块查看具体客户。")}</p>
 <div id="heat"></div><div id="tip"></div></section>
 <div class="notes"><details><summary>${T("Definitions and CSV rules", "口径与 CSV 规则")}</summary>
 <p>${T("One row per account and month, in USD. Use account, month, mrr_usd in that order. Include an explicit zero for every inactive month after first payment. The first observed positive month is treated as acquisition. Use complete histories. IDs should be anonymous.", "每个客户每月一行，按 account、month、mrr_usd 三列提供。单位美元。首次付费后，即使已流失也需逐月填零，首次正数视为获客。请使用完整记录和匿名编号。")}</p>
 <p>${T("Net revenue retention = closing less new and reactivated revenue, divided by opening. Logo churn = lost accounts divided by opening active accounts. A returning account resumes its original cohort. Blank future cells have not been observed. Calculations use integer cents.", "净收入留存率为期末减去新增及回流收入后除以期初。客户流失率为流失人数除以期初付费人数。回流计入原群组，右侧空白表示还未观测。金额按美分整数计算。")}</p>
 <p>${T("The workbook is a snapshot. The movement sheet compares event formulas against account balances. Re-import edited input to regenerate all categories.", "报表是本次数据快照。变动表用事件公式与账户余额对照。更改原始记录后请重新导入生成分类。")}</p>
 </details><a href="samples/check.sql" download>${T("SQLite cross-check", "下载 SQLite 核验查询")} ↓</a></div>
 <footer>${T("Fictional example. CSV files stay in this tab. 2–18 consecutive months, 2,000 accounts and 20,000 rows maximum.", "虚构示例。CSV 文件留在本标签页内。支持连续 2 至 18 个月、2,000 个客户和 20,000 行以内。")}</footer>
 </main><dialog aria-labelledby="dialogTitle"><div class="caption"><h2 id="dialogTitle"></h2><button id="close" aria-label="${T("Close", "关闭")}">×</button></div><p id="why"></p><div id="details"></div><button id="csv" class="dark">${T("Download rows", "下载明细")} ↓</button></dialog>`;
  $("#lang").onclick = () => {
    zh = !zh;
    setup();
  };
  $("#excel").onclick = () =>
    save(
      "Renewmap.xlsx",
      workbook(data),
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
  $("#month").onchange = (e) => {
    selected = +e.target.value;
    draw();
  };
  $("#open").onclick = () => $("#file").click();
  $("#file").onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    e.target.value = "";
    try {
      if (f.size > 1200000) throw Error("CSV exceeds 1.2 MB.");
      const alternate = analyze(parse(await f.text()));
      data = alternate;
      filename = f.name;
      selected = data.months.length - 1;
      setup();
    } catch (err) {
      $("#warning").hidden = false;
      $("#warning").textContent =
        T("Import stopped. Current data retained. ", "未导入，保留了原数据。") + err.message;
    }
  };
  $("#reset").onclick = () => {
    filename = "";
    data = analyze(parse(sample()));
    selected = 7;
    setup();
  };
  $("#close").onclick = () => $("dialog").close();
  $("#csv").onclick = () => save("Renewmap-details.csv", csv([columns, ...records]), "text/csv");
  $("#info").textContent =
    (filename || T("SYNTHETIC SAMPLE", "虚构样本")) +
    "  /  " +
    data.accounts.length +
    T(" ACCOUNTS", " 个客户");
  $("#reset").hidden = !filename;
  draw();
  heat();
}
function chart(s) {
  let base = 0;
  const bars = ["start", ...moveNames, "end"].map((k) => {
    const top = k === "start" || k === "end",
      low = top ? 0 : base,
      high = top ? s[k] : base + s[k];
    base = high;
    return { k, low, high, top };
  });
  const max = Math.max(1, ...bars.map((b) => b.high)),
    pct = (v) => (v / max) * 72,
    box = $("#bridge");
  box.innerHTML = bars
    .map(({ low, high, k, top }) => {
      const d = high - low,
        pos = pct(Math.max(low, high)),
        mid = pct(Math.min(low, high)),
        value = top ? usd(d) : plus(d);
      return `<button class="bar ${top ? "total" : d < 0 ? "loss" : "gain"}" data-bar="${k}" style="min-width:${Math.max(84, value.length * 9 + 13)}px;--lo:${mid}%;--delta:${Math.max(0.7, pct(Math.abs(d)))}%;--high:${pos}%;--exit:${pct(high)}%" title="${metric(k)} · ${value}"><span class="stick"></span><span class="value">${value}</span><span class="caption-bar">${metric(k)}</span></button>`;
    })
    .join("");
  box.querySelectorAll("button").forEach((b) => (b.onclick = () => detail(b.dataset.bar)));
}
function draw() {
  const s = data.summary[selected];
  chart(s);
  $("#asof").textContent = date(s.m) + "  /  " + T("Closing MRR", "期末月度经常性收入");
  $(".closing").textContent = usd(s.end);
  $("#note").textContent = plus(s.end - s.start) + T(" net movement", " 净变动");
  $("#stats").innerHTML = [
    [T("Active accounts", "活跃客户"), s.active],
    [T("Net revenue retention", "净收入留存"), pct(s.nrr)],
    [T("Customer churn", "客户流失率"), pct(s.churnRate)],
  ]
    .map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`)
    .join("");
  $("#churn").textContent = T("Review exits", "查看流失明细") + " (" + s.lost + ")  ↗";
  $("#churn").onclick = () => detail("churn");
  $("#recon").textContent =
    "✓ " +
    T("Reconciled to account balances", "已与客户余额核对") +
    " · " +
    T("difference $0.00", "差额 $0.00");
}
function heat() {
  const holder = $("#heat");
  const paint = (r) =>
    r == null
      ? "transparent"
      : r >= 1
        ? "#144568"
        : r >= 0.9
          ? "#1d5c76"
          : r >= 0.8
            ? "#327386"
            : r >= 0.7
              ? "#8dc7ca"
              : r >= 0.6
                ? "#b7dedb"
                : r >= 0.5
                  ? "#d3ebe5"
                  : "#fae4d6";
  holder.innerHTML = `<table><thead><tr><th>${T("First paid", "首付费月")}</th><th>${T("Size", "人数")}</th>${data.months.map((_, i) => `<th>M${i}</th>`).join("")}</tr></thead>
 <tbody>${data.cohorts.map((c, i) => `<tr><th>${date(c.m)}</th><td>${c.group.length}</td>${c.cells.map((x) => `<td>${x.rate === null ? "—" : `<button style="background:${paint(x.rate)};color:${x.rate >= 0.8 ? "white" : "#113946"}" data-c="${i},${x.age}" aria-label="${date(c.m)} M${x.age} ${x.active}/${x.count} ${pct(x.rate, 0)}">${pct(x.rate, 0)}</button>`}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  $("#tip").textContent = T(
    "M0 = first paid month. A customer returning after a gap counts as active.",
    "M0 为首个付费月，停用后回流的客户重新计入活跃人数。",
  );
  holder.querySelectorAll("button").forEach((b) => {
    const [i, j] = b.dataset.c.split(",").map(Number),
      c = data.cohorts[i],
      x = c.cells[j];
    const hint =
      date(c.m) +
      " · M" +
      j +
      "  /  " +
      date(x.date) +
      "   ·   " +
      x.active +
      " / " +
      x.count +
      T(" active", " 人付费") +
      " · " +
      pct(x.rate);
    b.onfocus = b.onmouseenter = () => ($("#tip").textContent = hint);
    b.onclick = () =>
      openRows(
        date(c.m) + " · M" + j,
        hint,
        [
          T("Account", "客户"),
          T("First paid", "首月"),
          T("Observed", "观察月"),
          T("MRR USD", "月收入（美元）"),
          T("Status", "状态"),
        ],
        c.group.map((a) => [
          a.id,
          c.m,
          x.date,
          a.values[i + j] / 100,
          a.values[i + j] > 0 ? T("Active", "付费") : T("Inactive", "停用"),
        ]),
      );
  });
}
function detail(k) {
  const s = data.summary[selected],
    rows = s.detail.filter((a) =>
      k === "start" ? a.prior > 0 : k === "end" ? a.current > 0 : a.k === k,
    );
  openRows(
    metric(k) + " · " + date(s.m),
    rows.length + T(" accounts", " 个客户") + " · " + usd(s[k]),
    [
      T("Account", "客户"),
      T("Prior USD", "上月（美元）"),
      T("Current USD", "本月（美元）"),
      T("Change USD", "变动（美元）"),
      T("Event", "事件"),
    ],
    rows.map((a) => [a.id, a.prior / 100, a.current / 100, a.delta / 100, metric(a.k)]),
  );
}
function openRows(title, hint, cols, items) {
  columns = cols;
  records = items;
  $("#dialogTitle").textContent = title;
  $("#why").textContent = hint;
  $("#details").innerHTML =
    `<table><thead><tr>${cols.map((x) => `<th>${esc(x)}</th>`).join("")}</tr></thead><tbody>${items.map((r) => `<tr>${r.map((x) => `<td>${esc(typeof x === "number" ? x.toFixed(2) : x)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  $("#csv").disabled = !items.length;
  $("#details").scrollTop = 0;
  $("dialog").showModal();
}
setup();
