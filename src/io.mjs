export const $ = (sel, ctx = document) => ctx.querySelector(sel);
export function esc(s) {
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
export function save(file, body, type = "application/octet-stream") {
  const a = document.createElement("a"),
    link = URL.createObjectURL(body instanceof Blob ? body : new Blob([body], { type }));
  a.download = file;
  a.href = link;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(link), 45000);
}
export function csv(rows) {
  return (
    "\ufeff" +
    rows
      .map((row) =>
        row
          .map((item) => {
            let s = String(item ?? "");
            if (typeof item === "string" && /^\s*[=+\-@]/.test(s)) s = "'" + s;
            return '"' + s.replaceAll('"', '""') + '"';
          })
          .join(","),
      )
      .join("\r\n") +
    "\r\n"
  );
}
