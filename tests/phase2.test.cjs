const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { test } = require("node:test");
const PlanningRules = require("../pageweb/planning-rules.js");
const { CatalogService, getRequiredCourseCodes } = require("../server/catalog.cjs");
const { PlanService } = require("../server/plan.cjs");

const source = fs.readFileSync("pageweb/script.js", "utf8");
const html = fs.readFileSync("pageweb/index.html", "utf8");
const fixtures = JSON.parse(fs.readFileSync("tests/phase2-fixtures.json", "utf8"));
const winter = "hiver-2027";
const autumn = "automne-2027";
const project = fixtures.demandes.projet;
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
    setItem: (key, value) => {
      if (failWrite) throw new Error("Stockage indisponible");
      storage.set(key, value);
    },
    removeItem: (key) => storage.delete(key)
  };
  const upstreamFetch = async (url) => {
    if (offline) throw new Error("Panne d’essai");
    const { pathname, searchParams } = new URL(url);
    const id = pathname.split("/").at(-1);
    if (id !== "courses") {
      const structure = id === "117510" ? fixtures.structureInformatique : {};
      return { ok: true, json: async () => ({ id, courses: fixtures.programmes[id], ...structure }) };
    }
    const data = searchParams.get("courses_sigle").split(",").map((code) => {
      const course = { id: code, name: fixtures.cours[code], credits: 3, prerequisite_courses: [] };
      if (code === "IFT2255") course.available_terms = { winter: false, autumn: true };
      if (code === "IFT1025") {
        course.prerequisite_courses = ["IFT1015", "IFT1016"];
        course.requirements = { prerequisites: { type: "any", items: course.prerequisite_courses.map((id) => ({ type: "course", id })) } };
      }
      return course;
    });
    return { ok: true, json: async () => data };
  };
  const catalogService = new CatalogService({ fetch: upstreamFetch, now: () => 0 });
  const planService = new PlanService(catalogService);
  let failValidation = false;
  const fetch = async (url, options = {}) => {
    if (url === "/api/plans/validate" && options.method === "POST") {
      if (failValidation) throw new Error("Serveur indisponible");
      const { status, body } = await planService.validate(JSON.parse(options.body));
      return { ok: status === 200, json: async () => body };
    }
    const match = url.match(/^\/api\/programs\/(\d+)\/catalog$/);
    assert(match, "Le navigateur doit utiliser le backend REST");
    const catalog = await catalogService.getCatalog(match[1]);
    for (const course of catalog.courses) {
      if (schedules[course.code]) course.schedules = schedules[course.code];
    }
    return { ok: true, json: async () => JSON.parse(JSON.stringify(catalog)) };
  };
  const context = vm.createContext({
    document, fetch, PlanningRules, localStorage, URL, URLSearchParams, Blob, AbortSignal,
    window: { addEventListener() {} }, console: { error() {}, warn() {} }
  });
  const run = (code) => vm.runInContext(code, context);
  run(source);
  await new Promise(setImmediate);
  return {
    run,
    storage,
    persisted: () => JSON.parse(storage.get(storageKey) ?? "null"),
    failWrites: () => { failWrite = true; },
    failValidation: () => { failValidation = true; },
    downloads: () => downloads,
    node: (id) => elements.get("#" + id),
    select: (id, value, event = "change") => {
      const node = elements.get("#" + id);
      node.value = value;
      node.fire(event);
    },
    add: (code) => run(`addCourse(courses.find(({ code }) => code === ${JSON.stringify(code)}))`),
    catalog: (type) => run(`catalogType = ${JSON.stringify(type)}; renderCourses(); list.innerHTML`)
  };
}

test("T01 — recherche par sigle et par nom", async () => {
  const app = await prototype();
  for (const query of ["IFT1015", "programmation 1"]) {
    app.select("search", query, "input");
    assert.match(app.node("course-list").innerHTML, /IFT1015.*Programmation 1/s);
    assert.match(app.node("course-list").innerHTML, /3 crédits.*Aucun préalable/s);
  }
});

test("T02 — recherche sans résultat", async () => {
  const app = await prototype();
  app.select("search", "IFT7777", "input");
  assert.match(app.node("course-list").innerHTML, /Aucun cours trouvé/);
});

test("T03 — panne de Planifium", async () => {
  const app = await prototype({ offline: true });
  assert.equal(app.node("api-status").dataset.state, "error");
  assert.match(app.node("course-list").textContent, /indisponible/);
});

test("T04 — cours du programme, hors fiches chargées seulement comme préalables", async () => {
  const app = await prototype();
  const cards = app.catalog("courses");
  for (const code of fixtures.programmes["117510"]) assert(cards.includes(`<div class="course-code">${code}</div>`));
  assert(!cards.includes('<div class="course-code">IFT1016</div>'));
  assert(!cards.includes("MAT1400"));
});

test("T05 — changement de programme avec un cours planifié", async () => {
  const app = await prototype({ saved: { selectedSession: winter, sessionPlans: { [winter]: ["IFT1015"] } } });
  app.run('changeProgram("mathematiques", "119010")');
  await new Promise(setImmediate);
  assert.match(app.node("validation").innerHTML, /hors du programme : IFT1015/);
  assert.match(app.node("plan-list").innerHTML, /IFT1015/);
  assert.match(app.catalog("courses"), /MAT1400/);
  assert.deepEqual(app.persisted().sessionPlans[winter], ["IFT1015"]);
});

test("T06 — échec de sauvegarde du profil", async () => {
  const app = await prototype({ saved: { selectedField: "informatique", interest: "web" } });
  app.failWrites();
  app.run('changeProgram("mathematiques", "119010")');
  assert.equal(app.run("selectedField"), "informatique");
  assert.match(app.node("profile-status").textContent, /pas été enregistrée/);
  app.select("interest-select", "donnees");
  assert.equal(app.node("interest-select").value, "web");
  assert.equal(app.persisted().selectedField, "informatique");
  assert.equal(app.persisted().interest, "web");
});

test("T07 — l’un des deux préalables Planifium suffit", async () => {
  for (const code of ["IFT1015", "IFT1016"]) {
    const app = await prototype({ saved: { selectedSession: winter, completedCourses: [code] } });
    assert(await app.add("IFT1025"));
    assert.deepEqual(app.persisted().sessionPlans[winter], ["IFT1025"]);
  }
});

test("T08 — 15 + 3 accepté, 18 + 3 refusé", async () => {
  const { plan, ajout18, refus21 } = fixtures.plafond;
  const app = await prototype({ saved: {
    selectedSession: winter, sessionPlans: { [winter]: plan }, difficulty: "intense"
  } });
  assert(await app.add(ajout18));
  const snapshot = app.storage.get(storageKey);
  assert(!await app.add(refus21));
  assert.match(app.node("plan-status").textContent, /18 crédits/);
  assert.equal(app.run("getPlanMetrics().credits"), 18);
  assert.equal(app.storage.get(storageKey), snapshot);
});

test("T09 — préalable manquant", async () => {
  const app = await prototype({ saved: { selectedSession: winter } });
  assert(!await app.add("IFT1025"));
  assert.match(app.node("plan-status").textContent, /Préalable manquant/);
  assert.deepEqual(app.run("JSON.stringify(sessionPlans[selectedSession])"), "[]");
});

test("T10 — demande de projet en attente", async () => {
  const app = await prototype();
  assert.match(app.catalog("projects"), /Simuler une demande/);
  assert(app.run(`createRequest("${project}", new Date("${fixtures.demandes.envoi}"))`));
  assert.equal(app.run(`requestStatuses["${project}"].deadline`), new Date(fixtures.demandes.echeance).toISOString());
  app.run(`renderRequests(new Date("${fixtures.demandes.envoi}"))`);
  assert.match(app.node("requests-list").innerHTML, /En attente/);
  assert.equal(app.persisted(), null);
});

test("T11 — alerte sept jours avant l’échéance", async () => {
  const app = await prototype();
  app.run(`createRequest("${project}", new Date("${fixtures.demandes.envoi}")); renderAlerts(new Date("${fixtures.demandes.rappel}"))`);
  assert.match(app.node("alerts-list").innerHTML, /arrive à échéance/);
});

test("T12 — demande sans réponse expirée", async () => {
  const app = await prototype();
  app.run(`createRequest("${project}", new Date("${fixtures.demandes.envoi}"));
    renderAlerts(new Date("${fixtures.demandes.apresEcheance}"));
    renderRequests(new Date("${fixtures.demandes.apresEcheance}"))`);
  assert.match(app.node("alerts-list").innerHTML, /expirée/);
  assert.match(app.node("requests-list").innerHTML, /Expirée/);
});

test("T13 — intention en hiver 2027 et restauration du plan JSON", async () => {
  const app = await prototype();
  app.select("session-select", winter);
  assert(await app.add("IFT1015"));
  const restored = await prototype({ storage: app.storage });
  assert.deepEqual(restored.persisted().sessionPlans[winter], ["IFT1015"]);
  assert.deepEqual(restored.persisted().sessionPlans["automne-2026"], []);
  assert.match(restored.node("plan-list").innerHTML, /IFT1015.*Intention/s);
  await restored.node("save-plan").fire("click");
  assert.equal(restored.downloads(), 1);
});

test("T14 — un préalable planifié plus tôt permet une intention", async () => {
  const app = await prototype({ saved: { selectedSession: autumn, sessionPlans: { [winter]: ["IFT1015"] } } });
  assert.match(app.catalog("courses"), /Préalables planifiés : IFT1015/);
  assert(await app.add("IFT1025"));
  assert.deepEqual(app.persisted().completedCourses, []);
  app.run("render()");
  assert.match(app.node("plan-list").innerHTML, /IFT1025.*Intention/s);
});

test("T15 — doublon refusé entre sessions", async () => {
  const app = await prototype({ saved: { selectedSession: autumn, sessionPlans: { [winter]: ["IFT1015"] } } });
  assert(!await app.add("IFT1015"));
  assert.match(app.node("plan-status").textContent, /Déjà pris/);
});

test("T16 — préalables visibles sans modifier le plan", async () => {
  const app = await prototype();
  app.select("search", "IFT1025", "input");
  assert.match(app.node("course-list").innerHTML, /Préalables : IFT1015 ou IFT1016/);
  assert.equal(app.persisted(), null);
});

test("T17 — cours, projets et postes dans le catalogue", async () => {
  const app = await prototype();
  assert.match(app.catalog("courses"), /IFT1015/);
  assert.match(app.catalog("projects"), /Projet intégrateur/);
  assert.match(app.catalog("jobs"), /Auxiliaire/);
});

test("T18 — changement d’intérêt et relecture du profil", async () => {
  const app = await prototype({ saved: { interest: "web" } });
  assert.match(app.catalog("projects"), /application web/);
  assert.doesNotMatch(app.catalog("projects"), /Laboratoire de recherche/);
  app.select("interest-select", "donnees");
  assert.match(app.catalog("projects"), /Laboratoire de recherche/);
  assert.doesNotMatch(app.catalog("projects"), /application web/);
  assert.equal((await prototype({ storage: app.storage })).node("interest-select").value, "donnees");
});

test("T19 — chevauchement refusé, plan enregistré intact", async () => {
  const app = await prototype({ saved: { selectedSession: winter }, schedules: fixtures.conflit });
  assert(await app.add("IFT1015"));
  const snapshot = app.storage.get(storageKey);
  assert(!await app.add("IFT1005"));
  assert.match(app.node("plan-status").textContent, /Conflit d’horaire/);
  assert.equal(app.storage.get(storageKey), snapshot);
  app.run('sessionPlans[selectedSession].push("IFT1005"); renderValidation()');
  assert.match(app.node("validation").innerHTML, /Conflit d’horaire/);
  await app.node("save-plan").fire("click");
  assert.equal(app.downloads(), 0);
  assert.equal(app.storage.get(storageKey), snapshot);
});

test("B4 — disponibilité saisonnière et échec d’écriture d’un ajout", async () => {
  const app = await prototype({ saved: { selectedSession: winter, completedCourses: ["IFT1025"] } });
  assert(!await app.add("IFT2255"));
  assert.match(app.node("plan-status").textContent, /absent de cette session/);
  app.failWrites();
  assert(!await app.add("IFT1015"));
  assert.match(app.node("plan-status").textContent, /pas été enregistrée/);
  assert.equal(app.run("sessionPlans[selectedSession].length"), 0);
});

test("Le remplissage privilégie les cours admissibles du tronc commun", async () => {
  const app = await prototype({ saved: { selectedSession: winter, difficulty: "light" } });
  const cards = app.catalog("courses");
  assert.match(cards, /IFT1015[\s\S]*?Obligatoire \(tronc commun\)/);
  assert(cards.indexOf("IFT1015") < cards.indexOf("IFT3275"));
  await app.node("fill-plan").fire("click");
  assert.deepEqual(app.persisted().sessionPlans[winter], ["IFT1015", "IFT1065"]);
});

test("Le tronc commun tolère les fiches de cours dans les blocs", async () => {
  const required = JSON.stringify([...getRequiredCourseCodes({
    paths: [{ segments: ["commun", "orientation-a"] }, { segments: ["commun", "orientation-b"] }],
    segments: [
      { id: "commun", blocs: [{ type: "Obligatoire", courses: [{ id: "IFT1015" }, "IFT1065"] }] },
      { id: "orientation-a", blocs: [{ type: "Obligatoire", courses: ["IFT3275"] }] },
      { id: "orientation-b", blocs: [] }
    ]
  })].sort());
  assert.equal(required, '["IFT1015","IFT1065"]');
});


test("Backend - panne de validation : aucune sauvegarde", async () => {
  const app = await prototype({ saved: { selectedSession: winter } });
  const snapshot = app.storage.get(storageKey);
  app.failValidation();
  assert(!await app.add("IFT1015"));
  assert.match(app.node("plan-status").textContent, /serveur de validation est indisponible/);
  assert.equal(app.storage.get(storageKey), snapshot);
});

test("Backend - les préalables ne peuvent pas être contournés côté navigateur", async () => {
  const app = await prototype({ saved: { selectedSession: winter } });
  const snapshot = app.storage.get(storageKey);
  app.run('Object.assign(courses.find(course => course.code === "IFT1025"), { prereqs: [], prerequisiteRule: null })');
  assert(!await app.add("IFT1025"));
  assert.match(app.node("plan-status").textContent, /Préalable manquant/);
  assert.equal(app.storage.get(storageKey), snapshot);
});
