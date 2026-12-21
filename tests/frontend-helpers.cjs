const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const PlanningRules = require("../pageweb/planning-rules.js");
const base = process.env.TEST_API_URL;
assert(base, "Lancez ces tests avec python -m tests.run_tests (serveur FastAPI de test).");

const source = fs.readFileSync("pageweb/script.js", "utf8");
const html = fs.readFileSync("pageweb/index.html", "utf8");
const fixtures = JSON.parse(fs.readFileSync("tests/phase2-fixtures.json", "utf8"));
const winter = "hiver-2027";
const autumn = "automne-2027";
const storageKey = "mon-cheminement-plan";

function element(properties = {}) {
  const handlers = new Map();
  return {
    value: "", checked: false, hidden: false, textContent: "", innerHTML: "",
    dataset: {}, style: {}, classList: { toggle() {} },
    querySelector: () => element(), querySelectorAll: () => [],
    addEventListener: (type, callback) => handlers.set(type, callback),
    fire: (type) => handlers.get(type)?.(),
    setAttribute() {}, appendChild() {}, insertAdjacentHTML() {},
    ...properties
  };
}

async function prototype({ saved, storage, offline = false, schedules = {} } = {}) {
  const elements = new Map();
  for (const [, id] of html.matchAll(/\bid="([^"]+)"/g)) elements.set("#" + id, element());
  const sessionSelect = elements.get("#session-select");
  const options = [...html.matchAll(/<option value="([a-z]+-20\d\d)"/g)].map(([, value]) => ({ value, disabled: false }));
  Object.assign(sessionSelect, {
    value: "automne-2026",
    options,
    querySelectorAll: () => options,
    querySelector: (selector) => options.find(({ value }) => selector.includes(value))
  });
  Object.defineProperty(sessionSelect, "selectedIndex", { get: () => options.findIndex(({ value }) => value === sessionSelect.value) });
  elements.get("#session-total").value = "3";
  const document = {
    querySelector: (selector) => {
      assert(elements.has(selector), `Élément HTML manquant : ${selector}`);
      return elements.get(selector);
    },
    querySelectorAll: () => [],
    createElement: () => element({ click: () => { downloads += 1; } })
  };
  let downloads = 0;
  let failWrite = false;
  storage ||= new Map();
  if (saved) storage.set(storageKey, JSON.stringify(saved));
  const localStorage = {
    getItem: (key) => storage.get(key) ?? null,
    removeItem: (key) => storage.delete(key)
  };
  let failValidation = false;
  // Les appels REST sont réellement traités par FastAPI avec un fichier SQLite temporaire.
  const fetch = async (url, options = {}) => {
    assert(url.startsWith("/api/"), "Le navigateur doit utiliser le backend REST");
    if (offline && url.includes("/programs/")) return { ok: false, json: async () => ({ error: "Panne d'essai" }) };
    if (failValidation && url === "/api/plans/validate") throw new Error("Serveur indisponible");
    if (failWrite && url.startsWith("/api/state") && options.method && options.method !== "GET") {
      return { ok: false, json: async () => ({ reason: "Stockage indisponible" }) };
    }
    const headers = { ...options.headers };
    if (storage.has("cookie")) headers.Cookie = storage.get("cookie");
    if (Object.keys(schedules).length) headers["x-test-catalog"] = "conflict";
    const response = await globalThis.fetch(base + url, { ...options, headers });
    const cookie = response.headers.get("set-cookie");
    if (cookie) storage.set("cookie", cookie.split(";")[0]);
    return response;
  };
  const context = vm.createContext({
    document, fetch, PlanningRules, localStorage, URL, URLSearchParams, Blob, AbortSignal,
    window: { addEventListener() {} }, console: { error() {}, warn() {} }
  });
  const run = (code) => vm.runInContext(code, context);
  run(source);
  await run("initialization");
  return {
    run,
    storage,
    persisted: async () => (await (await fetch("/api/state")).json()).state,
    failWrites: () => { failWrite = true; },
    failValidation: () => { failValidation = true; },
    downloads: () => downloads,
    node: (id) => elements.get("#" + id),
    select: async (id, value, event = "change") => {
      const node = elements.get("#" + id);
      node.value = value;
      await node.fire(event);
    },
    add: (code) => run(`addCourse(courses.find(({ code }) => code === ${JSON.stringify(code)}))`),
    catalog: (type) => run(`catalogType = ${JSON.stringify(type)}; renderCourses(); list.innerHTML`)
  };
}

module.exports = { prototype, fixtures, winter, autumn };
