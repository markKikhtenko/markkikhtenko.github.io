import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { pages } from "../pages/index.mjs";

const root = process.cwd();
const port = Number(process.env.PORT || 4173);
const types = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".mp3": "audio/mpeg",
  ".pdf": "application/pdf",
  ".webp": "image/webp",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".woff2": "font/woff2",
  ".xml": "application/xml; charset=utf-8",
};

createServer((request, response) => {
  const pathname = decodeURIComponent(
    new URL(request.url, "http://localhost").pathname,
  );
  const section = pathname.split("/")[1];
  const subpage = pages.includes(section);
  if (subpage && pathname === "/" + section) {
    response.writeHead(308, { location: pathname + "/" });
    response.end();
    return;
  }
  const relative = pathname === "/downloads/Mark_Kikhtenko_CV.pdf"
    ? "dist" + pathname
    : pathname.replace(/^\/+/, "") + (pathname.endsWith("/") ? "index.html" : "");
  const file = normalize(join(root, subpage ? "pages" : "", relative));

  if (
    !file.startsWith(root) ||
    !existsSync(file) ||
    statSync(file).isDirectory()
  ) {
    response.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    response.end("Not found");
    return;
  }

  response.writeHead(200, {
    "content-type":
      types[extname(file).toLowerCase()] || "application/octet-stream",
    "cache-control": "no-cache",
  });
  createReadStream(file).pipe(response);
}).listen(port, "127.0.0.1", () => {
  console.log(`Beyond CV: http://127.0.0.1:${port}`);
});
