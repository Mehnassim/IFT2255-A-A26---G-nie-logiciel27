const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const { CatalogService, PROGRAM_IDS } = require("./catalog.cjs");
const { PlanService } = require("./plan.cjs");

const staticFiles = new Map([
  ["/", ["index.html", "text/html; charset=utf-8"]],
  ["/index.html", ["index.html", "text/html; charset=utf-8"]],
  ["/script.js", ["script.js", "text/javascript; charset=utf-8"]],
  ["/planning-rules.js", ["planning-rules.js", "text/javascript; charset=utf-8"]],
  ["/styles.css", ["styles.css", "text/css; charset=utf-8"]],
  ["/Cours.json", ["Cours.json", "application/json; charset=utf-8"]]
]);
const webRoot = path.join(__dirname, "..", "pageweb");
const MAX_BODY = 64 * 1024;

function json(response, status, data) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  response.end(JSON.stringify(data));
}

async function readJson(request) {
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers["content-type"] || "")) {
    throw Object.assign(new Error("Content-Type application/json requis."), { status: 415 });
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY) {
      // Continue à vider le corps sans le garder afin de pouvoir répondre 413.
      continue;
    }
    chunks.push(chunk);
  }
  if (size > MAX_BODY) throw Object.assign(new Error("Requête trop volumineuse."), { status: 413 });
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw Object.assign(new Error("JSON invalide."), { status: 400 });
  }
}

function createServer({ catalogService = new CatalogService() } = {}) {
  const planService = new PlanService(catalogService);
  return http.createServer(async (request, response) => {
    try {
      const pathname = new URL(request.url, "http://localhost").pathname;
      if (request.method === "GET" && pathname === "/api/health") return json(response, 200, { status: "ok" });
      const match = pathname.match(/^\/api\/programs\/([^/]+)\/catalog$/);
      if (request.method === "GET" && match) {
        if (!PROGRAM_IDS.has(match[1])) return json(response, 404, { error: "Programme inconnu." });
        try {
          return json(response, 200, await catalogService.getCatalog(match[1]));
        } catch {
          return json(response, 503, { error: "Le catalogue Planifium est momentanément indisponible." });
        }
      }
      if (request.method === "POST" && pathname === "/api/plans/validate") {
        const input = await readJson(request);
        try {
          const result = await planService.validate(input);
          return json(response, result.status, result.body);
        } catch {
          return json(response, 503, { valid: false, reason: "Le catalogue Planifium est momentanément indisponible." });
        }
      }
      if (request.method === "GET" && staticFiles.has(pathname)) {
        const [name, type] = staticFiles.get(pathname);
        const content = await fs.readFile(path.join(webRoot, name));
        response.writeHead(200, { "Content-Type": type, "X-Content-Type-Options": "nosniff" });
        response.end(content);
        return;
      }
      return json(response, 404, { error: "Ressource introuvable." });
    } catch (error) {
      if (!response.headersSent) json(response, error.status || 500, { error: error.status ? error.message : "Erreur interne." });
      else response.end();
    }
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT || 8000);
  createServer().listen(port, process.env.HOST || "127.0.0.1", () => console.log(`Mon cheminement : http://localhost:${port}`));
}

module.exports = { createServer };
