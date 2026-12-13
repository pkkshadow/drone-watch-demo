const http = require("node:http"),
  fs = require("node:fs"),
  path = require("node:path");
const mime = {
  html: "text/html; charset=utf-8",
  js: "text/javascript",
  wasm: "application/wasm",
  css: "text/css",
  webmanifest: "application/manifest+json",
  png: "image/png",
  woff2: "font/woff2",
  json: "application/json",
};
http
  .createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    const file = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
    if (
      !/^(index\.html|sw\.js|manifest\.webmanifest|(?:dist|icons|img|fonts|firmware|styles|src)\/[\w.-]+)$/.test(
        file,
      ) ||
      file.includes("..")
    )
      return res.writeHead(404).end();
    fs.readFile(file, (error, bytes) => {
      if (error) return res.writeHead(404).end();
      res.writeHead(200, {
        "Content-Type": mime[path.extname(file).slice(1)] || "text/plain",
        "Cache-Control": "no-cache",
      });
      res.end(bytes);
    });
  })
  .listen(4189, "127.0.0.1", () => console.log("http://127.0.0.1:4189"));
