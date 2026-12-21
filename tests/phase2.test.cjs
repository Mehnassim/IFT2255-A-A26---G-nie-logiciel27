const assert = require("node:assert/strict");
const { test } = require("node:test");
const { prototype, fixtures, winter, autumn } = require("./frontend-helpers.cjs");
const project = fixtures.demandes.projet;

test("T01 — recherche par sigle et par nom", async () => {
  const app = await prototype();
  for (const query of ["IFT1015", "programmation 1"]) {
    await app.select("search", query, "input");
    assert.match(app.node("course-list").innerHTML, /IFT1015.*Programmation 1/s);
    assert.match(app.node("course-list").innerHTML, /3 crédits.*Aucun préalable/s);
  }
});

test("T02 — recherche sans résultat", async () => {
  const app = await prototype();
  await app.select("search", "IFT7777", "input");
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
  await app.run('changeProgram("mathematiques", "119010")');
  assert.match(app.node("validation").innerHTML, /hors du programme : IFT1015/);
  assert.match(app.node("plan-list").innerHTML, /IFT1015/);
  assert.match(app.catalog("courses"), /MAT1400/);
  assert.deepEqual((await app.persisted()).sessionPlans[winter], ["IFT1015"]);
});

test("T06 — échec de sauvegarde du profil", async () => {
  const app = await prototype({ saved: { selectedField: "informatique", interest: "web" } });
  app.failWrites();
  await app.run('changeProgram("mathematiques", "119010")');
  assert.equal(app.run("selectedField"), "informatique");
  assert.match(app.node("profile-status").textContent, /pas été enregistrée/);
  await app.select("interest-select", "donnees");
  assert.equal(app.node("interest-select").value, "web");
  assert.equal((await app.persisted()).selectedField, "informatique");
  assert.equal((await app.persisted()).interest, "web");
});

test("T07 — l’un des deux préalables Planifium suffit", async () => {
  for (const code of ["IFT1015", "IFT1016"]) {
    const app = await prototype({ saved: { selectedSession: winter, completedCourses: [code] } });
    assert(await app.add("IFT1025"));
    assert.deepEqual((await app.persisted()).sessionPlans[winter], ["IFT1025"]);
  }
});

test("T08 — 15 + 3 accepté, 18 + 3 refusé", async () => {
  const { plan, ajout18, refus21 } = fixtures.plafond;
  const app = await prototype({ saved: {
    selectedSession: winter, sessionPlans: { [winter]: plan }, difficulty: "intense"
  } });
  assert(await app.add(ajout18));
  const snapshot = JSON.stringify(await app.persisted());
  assert(!await app.add(refus21));
  assert.match(app.node("plan-status").textContent, /18 crédits/);
  assert.equal(app.run("getPlanMetrics().credits"), 18);
  assert.equal(JSON.stringify(await app.persisted()), snapshot);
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
  assert(await app.run(`createRequest("${project}", new Date("${fixtures.demandes.envoi}"))`));
  assert.equal(app.run(`requestStatuses["${project}"].deadline`), new Date(fixtures.demandes.echeance).toISOString());
  app.run(`renderRequests(new Date("${fixtures.demandes.envoi}"))`);
  assert.match(app.node("requests-list").innerHTML, /En attente/);
  assert.equal((await app.persisted()).requestStatuses[project].deadline, new Date(fixtures.demandes.echeance).toISOString());
  const restored = await prototype({ storage: app.storage });
  assert.equal(restored.run(`requestStatuses["${project}"].deadline`), new Date(fixtures.demandes.echeance).toISOString());
});

test("T11 — alerte sept jours avant l’échéance", async () => {
  const app = await prototype();
  await app.run(`createRequest("${project}", new Date("${fixtures.demandes.envoi}"))`);
  app.run(`renderAlerts(new Date("${fixtures.demandes.rappel}"))`);
  assert.match(app.node("alerts-list").innerHTML, /arrive à échéance/);
});

test("T12 — demande sans réponse expirée", async () => {
  const app = await prototype();
  await app.run(`createRequest("${project}", new Date("${fixtures.demandes.envoi}"))`);
  app.run(`renderAlerts(new Date("${fixtures.demandes.apresEcheance}"));
    renderRequests(new Date("${fixtures.demandes.apresEcheance}"))`);
  assert.match(app.node("alerts-list").innerHTML, /expirée/);
  assert.match(app.node("requests-list").innerHTML, /Expirée/);
});

test("T13 — intention en hiver 2027 et restauration du plan JSON", async () => {
  const app = await prototype();
  await app.select("session-select", winter);
  assert(await app.add("IFT1015"));
  const restored = await prototype({ storage: app.storage });
  assert.deepEqual((await restored.persisted()).sessionPlans[winter], ["IFT1015"]);
  assert.deepEqual((await restored.persisted()).sessionPlans["automne-2026"], []);
  assert.match(restored.node("plan-list").innerHTML, /IFT1015.*Intention/s);
  await restored.node("save-plan").fire("click");
  assert.equal(restored.downloads(), 1);
});

test("T14 — un préalable planifié plus tôt permet une intention", async () => {
  const app = await prototype({ saved: { selectedSession: autumn, sessionPlans: { [winter]: ["IFT1015"] } } });
  assert.match(app.catalog("courses"), /Préalables planifiés : IFT1015/);
  assert(await app.add("IFT1025"));
  assert.deepEqual((await app.persisted()).completedCourses, []);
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
  await app.select("search", "IFT1025", "input");
  assert.match(app.node("course-list").innerHTML, /Préalables : IFT1015 ou IFT1016/);
  assert.equal(await app.persisted(), null);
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
  await app.select("interest-select", "donnees");
  assert.match(app.catalog("projects"), /Laboratoire de recherche/);
  assert.doesNotMatch(app.catalog("projects"), /application web/);
  assert.equal((await prototype({ storage: app.storage })).node("interest-select").value, "donnees");
});

test("T19 — chevauchement refusé, plan enregistré intact", async () => {
  const app = await prototype({ saved: { selectedSession: winter }, schedules: fixtures.conflit });
  assert(await app.add("IFT1015"));
  const snapshot = JSON.stringify(await app.persisted());
  assert(!await app.add("IFT1005"));
  assert.match(app.node("plan-status").textContent, /Conflit d’horaire/);
  assert.equal(JSON.stringify(await app.persisted()), snapshot);
  app.run('sessionPlans[selectedSession].push("IFT1005"); renderValidation()');
  assert.match(app.node("validation").innerHTML, /Conflit d’horaire/);
  await app.node("save-plan").fire("click");
  assert.equal(app.downloads(), 0);
  assert.equal(JSON.stringify(await app.persisted()), snapshot);
});
