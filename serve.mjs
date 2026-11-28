import { createServer } from "node:http";
import { readFile } from "node:fs/promises";

const root = new URL("./", import.meta.url);
const port = Number(process.env.VULCANIA_PORT || 4173);
const host = process.env.VULCANIA_HOST || "127.0.0.1";
const files = new Map([
  ["/", ["index.html", "text/html; charset=utf-8"]],
  ["/index.html", ["index.html", "text/html; charset=utf-8"]],
  ["/styles.css", ["styles.css", "text/css; charset=utf-8"]],
  ["/catalogo.csv", ["catalogo.csv", "text/csv; charset=utf-8"]],
  ...["app.js", "catalog.js", "config.js", "gallery-masks.js"].map(file => ["/" + file, [file, "text/javascript; charset=utf-8"]])
]);

createServer(async (request, response) => {
  let pathname;
  try {
    pathname = new URL(request.url, "http://localhost").pathname;
  } catch {
    response.writeHead(400).end();
    return;
  }
  const asset = /^\/assets\/[a-z0-9-]+\.(png|jpg)$/.exec(pathname);
  const file = files.get(pathname) || (asset && [pathname.slice(1), asset[1] === "png" ? "image/png" : "image/jpeg"]);
  if (!["GET", "HEAD"].includes(request.method)) {
    response.writeHead(405, { Allow: "GET, HEAD" }).end();
    return;
  }
  if (!file) {
    response.writeHead(404).end();
    return;
  }
  try {
    const content = await readFile(new URL(file[0], root));
    response.writeHead(200, { "Content-Type": file[1], "Content-Length": content.length });
    response.end(request.method === "HEAD" ? undefined : content);
  } catch {
    response.writeHead(404).end();
  }
}).listen(port, host, () => {
  console.log(`Vulcania disponible en http://${host}:${port}`);
});
