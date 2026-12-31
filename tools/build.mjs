import { build } from "esbuild";
import { copyFileSync } from "node:fs";
await build({
  entryPoints: ["src/app.mjs"],
  bundle: true,
  minify: true,
  format: "esm",
  target: "es2022",
  outfile: "docs/app.js",
  legalComments: "eof",
});
copyFileSync("node_modules/fflate/LICENSE", "docs/fflate-LICENSE.txt");

await import("./fixture.mjs");
