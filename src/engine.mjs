export function sample() {
  let seed = 561;
  const draw = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  let n = 0;
  const rows = ["account,month,mrr_usd"];
  const quotas = [28, 25, 23, 20, 24, 17, 21, 16, 13];
  for (let i = 0; i < quotas.length; i++)
    for (let a = 0; a < quotas[i]; a++) {
      const name = "RM-" + String(++n).padStart(3, "0");
      let value = draw() < 0.45 ? 39 : draw() < 0.55 ? 79 : 149;
      for (let j = i; j < quotas.length; j++) {
        if (j !== i) {
          let x = draw();
          if (!value) value = x < 0.14 ? 79 : 0;
          else if (x < (i === 3 ? 0.21 : 0.073) + (j === 7 ? 0.04 : 0)) value = 0;
          else if (x < 0.29) value += 30;
          else if (x < 0.41 && value > 39) value -= 20;
        }
        rows.push(name + ",2026-0" + (j + 1) + "," + value + ".00");
      }
    }
  return rows.join("\r\n") + "\r\n";
}
function unpack(s) {
  let rows = [],
    r = [],
    val = "",
    quoted = false,
    closed = false;
  for (let i = 0; i <= s.length; i++) {
    const c = i === s.length ? "\n" : s[i];
    if (quoted) {
      if (c === '"') {
        if (s[i + 1] === '"') {
          val += '"';
          i++;
        } else {
          quoted = false;
          closed = true;
        }
      } else val += c;
      continue;
    }
    if (c === "," || c === "\n" || c === "\r") {
      r.push(val.trim());
      closed = false;
      val = "";
      if (c !== ",") {
        if (r.some(Boolean)) rows.push(r);
        r = [];
        if (c === "\r" && s[i + 1] === "\n") i++;
      }
    } else if (closed) throw Error("CSV: unexpected text after quotes.");
    else if (c === '"' && val === "") quoted = true;
    else val += c;
  }
  if (quoted) throw Error("CSV: unclosed quote.");
  return rows;
}
export function parse(s) {
  if (s.length > 1200000) throw Error("Maximum size is 1.2 MB.");
  const [head, ...items] = unpack(s.replace(/^\uFEFF/, ""));
  if (head?.join(",") !== "account,month,mrr_usd" || head.length !== 3)
    throw Error("Use the exact columns account,month,mrr_usd.");
  if (items.length < 2 || items.length > 20000) throw Error("Provide 2–20,000 monthly records.");
  const accounts = new Map(),
    periods = new Set();
  for (let i = 0; i < items.length; i++) {
    const row = items[i],
      [id, month, amt] = row,
      bad = (msg) => {
        throw Error("Record " + (i + 2) + " · " + msg);
      };
    if (row.length !== 3 || !/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,31}$/.test(id))
      bad("Check the account ID or column count.");
    if (!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month)) bad("Month must be YYYY-MM.");
    if (!/^\d{1,7}(?:\.\d{1,2})?$/.test(amt))
      bad("Supply a nonnegative USD value with up to two decimal places.");
    const [a, b = ""] = amt.split("."),
      v = Number(a) * 100 + Number(b.padEnd(2, "0"));
    if (!accounts.has(id)) accounts.set(id, new Map());
    const acc = accounts.get(id);
    if (acc.has(month)) bad("Duplicate " + id + " / " + month + ".");
    acc.set(month, v);
    periods.add(month);
  }
  const months = [...periods].sort();
  if (months.length < 2 || months.length > 18 || accounts.size > 2000)
    throw Error("Use 2–18 months and up to 2,000 accounts.");
  for (let i = 1; i < months.length; i++) {
    const [y, m] = months[i - 1].split("-").map(Number),
      next = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7);
    if (next !== months[i]) throw Error("Missing reporting month " + next + ".");
  }
  let clean = [];
  for (let [id, map] of accounts) {
    const first = months.findIndex((m) => map.get(m) > 0);
    if (first < 0) throw Error(id + " never has a positive month.");
    const values = months.map((m, j) => {
      if (j >= first && !map.has(m))
        throw Error("Missing " + id + " / " + m + ". Use an explicit 0 only if inactive.");
      return map.get(m) || 0;
    });
    clean.push({ id, first, values });
  }
  return {
    months,
    accounts: clean.sort((a, b) => a.id.localeCompare(b.id)),
    records: items.length,
  };
}
export const moveNames = ["new", "expansion", "return", "contraction", "churn"];
export function analyze(data) {
  const { months, accounts } = data;
  const summary = months.map((m, j) => {
    const row = {
      m,
      start: 0,
      end: 0,
      new: 0,
      expansion: 0,
      return: 0,
      contraction: 0,
      churn: 0,
      active: 0,
      base: 0,
      lost: 0,
      detail: [],
    };
    for (const a of accounts) {
      if (a.first > j) continue;
      const prev = a.values[j - 1] || 0,
        now = a.values[j],
        delta = now - prev;
      let k =
        prev === 0 && now > 0
          ? j === a.first
            ? "new"
            : "return"
          : prev > 0 && !now
            ? "churn"
            : delta > 0
              ? "expansion"
              : delta < 0
                ? "contraction"
                : now
                  ? "steady"
                  : "dormant";
      if (delta) row[k] += delta;
      row.active += Number(now > 0);
      row.base += Number(prev > 0);
      row.lost += Number(k === "churn");
      row.start += prev;
      row.end += now;
      row.detail.push({ id: a.id, prior: prev, current: now, delta, k, joined: months[a.first] });
    }
    const close = moveNames.reduce((x, k) => x + row[k], row.start);
    if (close !== row.end) throw Error("Movement reconciliation failed");
    row.nrr = row.start ? (row.end - row.new - row.return) / row.start : null;
    row.churnRate = row.base ? row.lost / row.base : null;
    return row;
  });
  const cohorts = months.map((m, i) => {
    const group = accounts.filter((a) => a.first === i);
    const cells = months.slice(i).map((date, j) => {
      const active = group.filter((a) => a.values[i + j] > 0).length;
      return {
        date,
        age: j,
        i,
        active,
        count: group.length,
        rate: group.length ? active / group.length : null,
      };
    });
    return { m, group, cells };
  });
  return { ...data, summary, cohorts };
}
export const usd = (x) =>
  new Intl.NumberFormat("en-US", {
    currency: "USD",
    style: "currency",
    minimumFractionDigits: x % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(x / 100);
export const pct = (x, places = 1) => (x == null ? "—" : (x * 100).toFixed(places) + "%");
