import { existsSync, readFileSync } from "node:fs";
import { pages, pageFiles } from "../pages/index.mjs";
import { dirname, extname, join } from "node:path";
import { spawnSync } from "node:child_process";
import { runInNewContext } from "node:vm";

const root = process.cwd();
const { version } = JSON.parse(readFileSync("package.json", "utf8"));
const icons = {
  "assets/favicon-32.png": 32,
  "assets/apple-touch-icon.png": 180,
  "assets/favicon-192.png": 192,
  "assets/favicon-512.png": 512,
};
const pageScripts = pageFiles("map.js", "places.js", "flight.js");
const required = [
  "index.html",
  "assets/styles.css",
  "assets/content.js",
  "assets/details.js",
  "assets/events.js",
  ...pageScripts,
  ...pageFiles("index.html", "map.css", "flight.mp3", "orbit.mp3", "sky.webp", "disc.webp"),
  "assets/app.js",
  "assets/effects.js",
  "assets/galaxy.js",
  "assets/orientation.js",
  "assets/cow.svg",
  "assets/architecture.svg",
  "assets/fonts/manrope-cyrillic-wght-normal.woff2",
  "assets/fonts/manrope-latin-wght-normal.woff2",
  "assets/fonts/Manrope-LICENSE.txt",
  "favicon.ico",
  ...Object.keys(icons),
  "assets/favicon.svg",
  "assets/og-cover.png",
  "assets/beyond-cv-personal.avif",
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
  "<title>Mark Kikhtenko — Engineering Portfolio</title>",
  'href="https://t.me/Kikhtenko_Mark"',
  'rel="canonical" href="https://markkikhtenko.github.io/"',
  'property="og:image"',
  'name="twitter:card" content="summary_large_image"',
  ...["content", "details", "events", "effects", "app", "galaxy", "orientation"].map((file) => `src="assets/${file}.js?v=${version}"`),
  `href="assets/styles.css?v=${version}"`,
];
for (const fragment of requiredFragments) {
  if (!html.includes(fragment))
    errors.push(`index.html is missing: ${fragment}`);
}

const ids = new Set(
  [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]),
);
const { groups, cases, labProjects } = runInNewContext(readFileSync("assets/content.js", "utf8") + "\n({groups, cases, labProjects})");
for (const project of labProjects) {
  if (project.cover && !existsSync(join(root, "assets", "lab", project.cover)))
    errors.push(`Missing lab cover for ${project.name}`);
  if (!existsSync(join(root, "assets", "lab", project.image + ".png")))
    errors.push(`Missing lab screenshot for ${project.name}`);
  if (!project.question || !project.scenario || !project.caption ||
      !project.decisions?.length || project.decisions.some(([title, text]) => !title || !text))
    errors.push(`Incomplete lab description for ${project.name}`);
}
const publicDocs = ["index.html", "sitemap.xml", "robots.txt", "README.md", "CHANGELOG.md", "site.webmanifest"]
  .map(file => readFileSync(file, "utf8")).join("\n");
for (const page of pages) {
  const dir = join("pages", page);
  const places = runInNewContext(readFileSync(join(dir,"places.js"), "utf8") + "\nplaces");
  const entry = readFileSync(join(dir,"index.html"), "utf8");
  for (const name of ["events", "galaxy"]) {
    if (!entry.includes(`src="../assets/${name}.js?v=${version}"`))
      errors.push(`Missing shared script: ${name}`);
  }
  if (!entry.includes('name="robots" content="noindex, nofollow, noarchive"'))
    errors.push("Missing robots directive");
  if (publicDocs.toLowerCase().includes(page.toLowerCase() + "/"))
    errors.push("Unlisted URL found in public documents");
  for (const c of cases) {
    if (!places[c.id] || !existsSync(join(dir, `planet-${places[c.id][1]}.webp`)))
      errors.push(`Missing planet for ${c.id}`);
  }
}
const stages = [...html.matchAll(/class="step" href="#group-([^"]+)"[\s\S]*?class="eyebrow">([^<]+)/g)];
if (stages.length !== groups.length) errors.push("Missing career stage");
for (const [i, group] of groups.entries()) {
  ids.add("group-" + group.id);
  const stage = stages.at(-1 - i);
  if (stage?.[1] !== group.id || stage[2] !== group.period)
    errors.push(`Career path does not match project group ${group.id}`);
}
for (const [, anchor] of html.matchAll(/href="#([^"]+)"/g)) {
  if (!ids.has(anchor)) errors.push(`Broken internal anchor: #${anchor}`);
}

for (const [, attribute, target] of html.matchAll(/\b(href|src)="([^"]+)"/g)) {
  if (/^(?:https?:|mailto:|#|data:)/.test(target)) continue;
  const path = target.split(/[?#]/, 1)[0];
  // The actual PDF is built and checked by the deployment workflow.
  if (path === "downloads/Mark_Kikhtenko_CV.pdf") continue;
  const resolved = join(root, dirname("index.html"), path);
  if (!existsSync(resolved))
    errors.push(`Broken local ${attribute}: ${target}`);
}

for (const file of [
  "assets/content.js",
  "assets/details.js",
  "assets/events.js",
  ...pageScripts,
  "assets/app.js",
  "assets/effects.js",
  "assets/galaxy.js",
  "assets/orientation.js",
  "scripts/build.mjs",
  "scripts/resume.mjs",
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
  .filter((file) => existsSync(join(root, file)) && ![".png", ".ico", ".woff2", ".avif", ".mp3", ".webp"].includes(extname(file)))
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

for (const [, username] of publicText.matchAll(/https:\/\/t\.me\/(\w+)/gi)) {
  if (username !== "Kikhtenko_Mark") errors.push("Unexpected Telegram link");
}
const manifest = JSON.parse(readFileSync("site.webmanifest", "utf8"));
for (const icon of manifest.icons) {
  if (!existsSync(icon.src)) errors.push(`Missing manifest icon: ${icon.src}`);
}
for (const [path, width] of Object.entries({ ...icons, "assets/og-cover.png": 1200 })) {
  if (!existsSync(path)) continue;
  const height = width === 1200 ? 630 : width;
  const png = readFileSync(path);
  const isPng = png
    .subarray(0, 8)
    .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (!isPng) errors.push(`${path} is not a valid PNG`);
  if (
    isPng &&
    (png.readUInt32BE(16) !== width || png.readUInt32BE(20) !== height)
  ) {
    errors.push(`${path} must be ${width}×${height}`);
  }
}

if (errors.length) {
  console.error(errors.map((error) => `✗ ${error}`).join("\n"));
  process.exit(1);
}

console.log(
  `✓ Beyond CV validation passed (${required.length} required files)`,
);
