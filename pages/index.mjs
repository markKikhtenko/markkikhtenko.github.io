import { readdirSync } from "node:fs";
import { join } from "node:path";

export const pages = readdirSync("pages", { withFileTypes: true })
  .filter(entry => entry.isDirectory() && /^[a-z0-9-]+$/.test(entry.name))
  .map(entry => entry.name);

export function pageFiles(...files) {
  return pages.flatMap(page => files.map(file => join("pages", page, file)));
}
