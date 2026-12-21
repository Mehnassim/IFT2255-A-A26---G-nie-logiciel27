const assert = require("node:assert/strict");
const { test } = require("node:test");
const { prototype, fixtures, winter, autumn } = require("./frontend-helpers.cjs");
const PlanningRules = require("../pageweb/planning-rules.js");

test("IFT1065 — afficher les exigences du cégep sans exiger de cours universitaire", async () => {
  const app = await prototype({ saved: { selectedSession: winter } });
  assert(await app.add("IFT1065"));
  assert(await app.run("verifyCurrentPlan()"));
  assert.match(app.catalog("courses"), /collégiaux.*201-103-77.*201-105-77/);
  assert.doesNotMatch(app.node("completed-courses").innerHTML, /201-103-77|201-105-77/);
});

test("IFT2015 — exiger les deux préalables avant la session choisie", async () => {
  const app = await prototype({ saved: { selectedSession: winter, completedCourses: ["IFT1015"] } });
  assert(!await app.add("IFT2015"));
  assert.match(app.node("plan-status").textContent, /IFT1025.*IFT1065/);
  assert(await app.add("IFT1065"));
  assert(await app.add("IFT1025"));
  assert(!await app.add("IFT2015"));
  await app.select("session-select", autumn);
  assert(await app.add("IFT2015"));
  assert(await app.run("verifyCurrentPlan()"));
  await app.select("session-select", winter);
  assert(await app.run('removeCourse("IFT1025")'));
  await app.node("save-plan").fire("click");
  assert.equal(app.downloads(), 0);
  assert.match(app.node("plan-status").textContent, /IFT2015.*IFT1025/);
});

test("IFT2125 — refuser l'ajout et l'export sans concomitants", async () => {
  const plan = ["IFT1015", "IFT1215", "IFT1575"];
  const app = await prototype({ saved: { selectedSession: winter, sessionPlans: { [winter]: plan } } });
  assert(!await app.add("IFT2125"));
  assert.match(app.node("plan-status").textContent, /IFT2015.*MAT1978 ou MAT1720/);
  assert.deepEqual((await app.persisted()).sessionPlans[winter], plan);

  // Ancien plan déjà enregistré avant la vérification des concomitants.
  app.run('sessionPlans[selectedSession].push("IFT2125"); renderValidation()');
  assert.match(app.node("validation").innerHTML, /IFT2125.*IFT2015/);
  await app.node("save-plan").fire("click");
  assert.equal(app.downloads(), 0);
});

test("IFT2125 — accepter les concomitants du trimestre et signaler leur retrait", async () => {
  const app = await prototype({ saved: { selectedSession: winter, completedCourses: ["IFT1025", "IFT1065"] } });
  assert(await app.add("IFT2015"));
  assert(!await app.add("IFT2125"));
  assert(await app.add("MAT1978"));
  assert(await app.add("IFT2125"));
  assert(await app.run("verifyCurrentPlan()"));
  assert(await app.run('removeCourse("MAT1978")'));
  assert(!await app.run("verifyCurrentPlan()"));
  assert.match(app.node("plan-status").textContent, /MAT1978 ou MAT1720/);
  assert(await app.add("MAT1720"));
  assert(await app.run("verifyCurrentPlan()"));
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

test("Priorités — compter les dépendances indirectes sans doublon ni boucle", () => {
  const courses = [
    { code: "MAT1400" },
    { code: "MAT1978", prereqs: ["MAT1400"] },
    { code: "IFT2125", coreqs: ["MAT1978", "IFT2125"] },
    { code: "A", prereqs: ["MAT1400", "IFT2125"], coreqs: ["B"] },
    { code: "B", coreqs: ["A"] }
  ];
  const scores = PlanningRules.coursePriorities(courses, []);
  assert.equal(scores.get("MAT1400"), 4);
  assert.equal(scores.get("MAT1978"), 3);
  assert.equal(scores.get("A"), 1);
  assert.equal(scores.get("B"), 1);
  assert.equal(PlanningRules.coursePriorities(courses, ["MAT1978"]).get("MAT1400"), 2);
});

test("Priorités — ne pas favoriser une alternative déjà satisfaite", () => {
  const courses = [
    { code: "A" }, { code: "B" }, { code: "C" },
    { code: "D", prerequisiteRule: { type: "all", items: [
      { type: "course", id: "A" },
      { type: "any", items: [{ type: "course", id: "B" }, { type: "course", id: "C" }] }
    ] } }
  ];
  const scores = PlanningRules.coursePriorities(courses, ["B"]);
  assert.equal(scores.get("A"), 1);
  assert.equal(scores.get("C"), 0);
  assert(!scores.has("B"));
});

test("Remplissage — conserver les choix et privilégier les dépendances malgré l'ordre du catalogue", async () => {
  const app = await prototype({ saved: {
    selectedSession: winter, difficulty: "light", sessionPlans: { [winter]: ["IFT1575"] }
  } });
  app.run("courses.reverse()");
  await app.node("fill-plan").fire("click");
  assert.deepEqual((await app.persisted()).sessionPlans[winter], ["IFT1575", "IFT1015"]);
  assert(await app.run("verifyCurrentPlan()"));
});

test("Le remplissage privilégie les cours admissibles du tronc commun", async () => {
  const app = await prototype({ saved: { selectedSession: winter, difficulty: "light" } });
  const cards = app.catalog("courses");
  assert.match(cards, /IFT1015[\s\S]*?Obligatoire \(tronc commun\)/);
  assert(cards.indexOf("IFT1015") < cards.indexOf("IFT3275"));
  await app.node("fill-plan").fire("click");
  assert.deepEqual((await app.persisted()).sessionPlans[winter], ["IFT1015", "IFT1065"]);
});

test("Backend - panne de validation : aucune sauvegarde", async () => {
  const app = await prototype({ saved: { selectedSession: winter } });
  const snapshot = JSON.stringify(await app.persisted());
  app.failValidation();
  assert(!await app.add("IFT1015"));
  assert.match(app.node("plan-status").textContent, /serveur de validation est indisponible/);
  assert.equal(JSON.stringify(await app.persisted()), snapshot);
});

test("Backend - les préalables ne peuvent pas être contournés côté navigateur", async () => {
  const app = await prototype({ saved: { selectedSession: winter } });
  const snapshot = JSON.stringify(await app.persisted());
  app.run('Object.assign(courses.find(course => course.code === "IFT1025"), { prereqs: [], prerequisiteRule: null })');
  assert(!await app.add("IFT1025"));
  assert.match(app.node("plan-status").textContent, /Préalable manquant/);
  assert.equal(JSON.stringify(await app.persisted()), snapshot);
});

test("CU retrait - succès, échec et persistance", async () => {
  const app = await prototype({ saved: { selectedSession: winter } });
  assert(await app.add("IFT1015"));
  assert(await app.run('removeCourse("IFT1015")'));
  assert.deepEqual((await app.persisted()).sessionPlans[winter], []);
  const snapshot = JSON.stringify(await app.persisted());
  assert(!await app.run('removeCourse("IFT1015")'));
  assert.equal(JSON.stringify(await app.persisted()), snapshot);
});

test("CU conformité - vérification explicite du serveur", async () => {
  const app = await prototype({ saved: { selectedSession: winter } });
  assert(await app.add("IFT1015"));
  assert(await app.run("verifyCurrentPlan()"));
  assert.match(app.node("plan-status").textContent, /serveur confirme/);
  app.failValidation();
  assert(!await app.run("verifyCurrentPlan()"));
  assert.match(app.node("plan-status").textContent, /indisponible/);
});

test("Bloc 01Y — privilégier une option du programme avant BIO1203, même si BIO1203 arrive en premier", async () => {
  const remaining = ["BIO1203", "COM2001", "ECN1050", "IFT3913"];
  const completedCourses = fixtures.programmes["117510"].filter((code) => !remaining.includes(code));
  const app = await prototype({ saved: { selectedSession: winter, difficulty: "light", completedCourses } });
  const cards = app.catalog("courses");
  assert(cards.indexOf("IFT3913") < cards.indexOf("BIO1203"));
  assert.match(cards, /BIO1203[\s\S]*?Autres disciplines \(bloc 01Y\)/);
  app.run('courses.sort((a, b) => Number(b.code === "BIO1203") - Number(a.code === "BIO1203"))');

  await app.node("fill-plan").fire("click");

  assert.deepEqual((await app.persisted()).sessionPlans[winter], ["IFT3913", "BIO1203"]);
});

test("Bloc 01Y — compter les crédits réussis et planifiés sans bloquer l’ajout manuel", async () => {
  const completedCourses = fixtures.programmes["117510"].filter((code) => !["COM2001", "ECN1050"].includes(code));
  const app = await prototype({ saved: {
    selectedSession: winter, completedCourses, sessionPlans: { [autumn]: ["COM2001"] }
  } });

  await app.node("fill-plan").fire("click");

  assert.deepEqual((await app.persisted()).sessionPlans[winter], []);
  assert(await app.add("ECN1050"));
});
