// Run after changing anything in css/ or js/, before committing:
//   node scripts/stamp_assets.mjs
// Adds ?v=<content hash> to the css/js links, so a browser never pairs a new
// page with an old saved style or script file.
import fs from "node:fs";
import { createHash } from "node:crypto";
process.chdir(new URL("..", import.meta.url).pathname);
for (const page of ["index.html", "products.html", "privacy.html"]) {
  const old = fs.readFileSync(page, "utf8");
  const html = old.replace(/((?:href|src)=")((?:css|js)\/[^"?]+)(?:\?v=\w+)?"/g, (_, a, f) =>
    `${a}${f}?v=${createHash("sha256").update(fs.readFileSync(f)).digest("hex").slice(0, 8)}"`);
  if (html !== old) { fs.writeFileSync(page, html); console.log("updated", page); }
}
