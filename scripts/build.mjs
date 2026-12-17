import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { pages } from "../pages/index.mjs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";

mkdirSync("dist", { recursive: true });
for (const path of [
  "index.html", "robots.txt", "sitemap.xml", "site.webmanifest",
  ".nojekyll", "favicon.ico", "assets",
]) {
  cpSync(path, `dist/${path}`, { recursive: true });
}
// Fingerprint deployed assets independently of the release version, so
// content-only edits cannot reuse stale JavaScript or CSS cache entries.
fingerprint("dist/index.html");
for (const page of pages) {
  cpSync(join("pages", page), join("dist", page), { recursive: true });
  fingerprint(join("dist", page, "index.html"));
}
console.log("Prepared static site in dist/ with fingerprinted assets");

function fingerprint(htmlPath) {
  const html = readFileSync(htmlPath, "utf8");
  const fingerprinted = html.replace(
    /((?:src|href)=")([a-zA-Z0-9._/-]+\.(?:js|css))\?v=[^"]+(")/g,
    (_, prefix, path, suffix) => {
      const hash = createHash("sha256")
        .update(readFileSync(join(dirname(htmlPath), path)))
        .digest("hex")
        .slice(0, 16);
      return `${prefix}${path}?v=${hash}${suffix}`;
    },
  );
  writeFileSync(htmlPath, fingerprinted);
}
