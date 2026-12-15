import { existsSync, readFileSync } from "node:fs";
import { dirname, extname, join } from "node:path";
import { spawnSync } from "node:child_process";

const root = process.cwd();
const required = [
  "index.html",
  "assets/styles.css",
  "assets/content.js",
  "assets/app.js",
  "assets/favicon.svg",
  "assets/og-cover.png",
  "robots.txt",
  "sitemap.xml",
  "site.webmanifest",
  ".github/workflows/pages.yml",
];
const errors = [];

for (const file of required) {
  if (!existsSync(join(root, file)))
    errors.push(`Missing required file: ${file}`);
}

const html = readFileSync(join(root, "index.html"), "utf8");
const requiredFragments = [
  "<title>Mark Kikhtenko | Beyond CV</title>",
  'rel="canonical" href="https://markkikhtenko.github.io/"',
  'property="og:image"',
  'name="twitter:card" content="summary_large_image"',
  'src="assets/content.js?v=1.0.0"',
  'src="assets/app.js?v=1.0.0"',
];
for (const fragment of requiredFragments) {
  if (!html.includes(fragment))
    errors.push(`index.html is missing: ${fragment}`);
}

const ids = new Set(
  [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]),
);
for (const [, anchor] of html.matchAll(/href="#([^"]+)"/g)) {
  if (!ids.has(anchor)) errors.push(`Broken internal anchor: #${anchor}`);
}

for (const [, attribute, target] of html.matchAll(/\b(href|src)="([^"]+)"/g)) {
  if (/^(?:https?:|mailto:|#|data:)/.test(target)) continue;
  const path = target.split(/[?#]/, 1)[0];
  const resolved = join(root, dirname("index.html"), path);
  if (!existsSync(resolved))
    errors.push(`Broken local ${attribute}: ${target}`);
}

for (const file of [
  "assets/content.js",
  "assets/app.js",
  "scripts/serve.mjs",
  "scripts/validate.mjs",
]) {
  const check = spawnSync(process.execPath, ["--check", join(root, file)], {
    encoding: "utf8",
  });
  if (check.status !== 0)
    errors.push(`${file} has invalid JavaScript: ${check.stderr.trim()}`);
}

const publicText = required
  .filter((file) => existsSync(join(root, file)) && extname(file) !== ".png")
  .map((file) => readFileSync(join(root, file), "utf8"))
  .join("\n");
if (/[A-Z]:\\Users\\|\/Users\/[^/]+\//i.test(publicText)) {
  errors.push("A local user path is present in public files");
}
if (
  /(api[_-]?key|client[_-]?secret|bearer\s+[a-z0-9._-]{12,}|-----BEGIN [A-Z ]+PRIVATE KEY-----)/i.test(
    publicText,
  )
) {
  errors.push("A possible credential is present in public files");
}

const pngPath = join(root, "assets/og-cover.png");
if (existsSync(pngPath)) {
  const png = readFileSync(pngPath);
  const isPng = png
    .subarray(0, 8)
    .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (!isPng) errors.push("assets/og-cover.png is not a valid PNG");
  if (
    isPng &&
    (png.readUInt32BE(16) !== 1200 || png.readUInt32BE(20) !== 630)
  ) {
    errors.push("assets/og-cover.png must be 1200×630");
  }
}

if (errors.length) {
  console.error(errors.map((error) => `✗ ${error}`).join("\n"));
  process.exit(1);
}

console.log(
  `✓ Beyond CV validation passed (${required.length} required files)`,
);
