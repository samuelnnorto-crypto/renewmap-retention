import { createServer } from "node:http";
import { stat, readFile } from "node:fs/promises";
import { resolve, sep, extname } from "node:path";
const home = resolve("docs");
const port = Number(process.env.PORT || 4173);
const types = {
  ".mjs": "text/javascript",
  ".txt": "text/plain; charset=utf-8",
  ".wav": "audio/wav",
  ".webmanifest": "application/manifest+json",
  ".csv": "text/csv; charset=utf-8",
  ".jpg": "image/jpeg",
  ".zip": "application/zip",
  ".step": "model/step",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".wasm": "application/wasm",
  ".json": "application/json",
  ".pdf": "application/pdf",
  ".mp4": "video/mp4",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};
export const server = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    const f = resolve(home, "." + (pathname.endsWith("/") ? pathname + "index.html" : pathname));
    if (!f.startsWith(home + sep) || !(await stat(f)).isFile()) throw Error();
    const data = await readFile(f);
    res.writeHead(200, {
      "Content-Type": types[extname(f)] || "application/octet-stream",
      "Content-Length": data.length,
      "Cache-Control": "no-cache",
    });
    res.end(req.method === "HEAD" ? undefined : data);
  } catch {
    res.writeHead(404);
    res.end("Not found");
  }
}).listen(port, "127.0.0.1", () =>
  console.log("Listening at http://127.0.0.1:" + server.address().port),
);
