const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createServer } = require("../server/index.cjs");
const { CatalogService } = require("../server/catalog.cjs");
const { SESSION_IDS } = require("../pageweb/planning-rules.js");

const sessionId = "hiver-2027";
const course = (code, { credits = 3, prereqs = [], schedule = "Lun 08:00-11:00", availableTerms } = {}) =>
  ({ code, name: code, credits, prereqs, prereqsKnown: true, schedules: [schedule], availableTerms });
const courses = [
  course("IFT1015"),
  course("IFT1025", { prereqs: ["IFT1015"], schedule: "Mar 08:00-11:00" }),
  course("IFT1005", { schedule: "Lun 10:00-12:00" }),
  course("IFT2255", { availableTerms: { winter: false } }),
  course("IFT9999", { credits: 19 })
];

function input(codes, overrides = {}) {
  return {
    programId: "117510", sessionId, mode: "add", difficulty: "intense",
    sessionPlans: Object.fromEntries(SESSION_IDS.map((id) => [id, id === sessionId ? codes : []])),
    selectedSchedules: {}, completedCourses: [], ...overrides
  };
}

test("API REST : catalogue, validation et erreurs HTTP", async (t) => {
  let offline = false;
  const catalogService = {
    async getCatalog(programId) {
      if (offline) throw new Error("Planifium indisponible");
      return { programId, courses, relatedCourses: courses, partial: false };
    }
  };
  const server = createServer({ catalogService });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  t.after(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  });
  const base = "http://127.0.0.1:" + server.address().port;
  const post = (data) => fetch(base + "/api/plans/validate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
  });

  await t.test("le serveur sert le frontend et le catalogue", async () => {
    const page = await fetch(base);
    assert.equal(page.status, 200);
    assert.match(await page.text(), /planning-rules.js/);
    const catalog = await fetch(base + "/api/programs/117510/catalog");
    assert.equal(catalog.status, 200);
    assert.equal((await catalog.json()).courses.length, courses.length);
    assert.equal((await fetch(base + "/api/programs/inconnu/catalog")).status, 404);
    assert.equal((await fetch(base + "/server/index.cjs")).status, 404);
  });

  await t.test("ajout autorisé et préalables vérifiés sur le serveur", async () => {
    const response = await post(input(["IFT1025"], { completedCourses: ["IFT1015"] }));
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { valid: true });
    const refused = await post(input(["IFT1025"]));
    assert.equal(refused.status, 422);
    assert.match((await refused.json()).reason, /Préalable/);
  });

  await t.test("validation refuse les horaires falsifiés et les conflits", async () => {
    const forged = await post(input(["IFT1015"], { selectedSchedules: { IFT1015: "Ven 15:00-18:00" } }));
    assert.equal(forged.status, 422);
    assert.match((await forged.json()).reason, /Horaire non autorisé/);
    const conflict = await post(input(["IFT1015", "IFT1005"]));
    assert.equal(conflict.status, 422);
    assert.match((await conflict.json()).reason, /Conflit/);
  });

  await t.test("validation refuse doublons, crédits et cours absents", async () => {
    for (const [codes, pattern] of [
      [["IFT1015", "IFT1015"], /Déjà pris/],
      [["IFT9999"], /18 crédits/],
      [["IFT2255"], /absent/],
      [["IFT7777"], /hors du programme/]
    ]) {
      const response = await post(input(codes));
      assert.equal(response.status, 422);
      assert.match((await response.json()).reason, pattern);
    }
  });

  await t.test("requêtes mal formées et panne Planifium", async () => {
    assert.equal((await post({})).status, 400);
    const invalid = await fetch(base + "/api/plans/validate", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: "{"
    });
    assert.equal(invalid.status, 400);
    offline = true;
    assert.equal((await fetch(base + "/api/programs/117510/catalog")).status, 503);
    assert.equal((await post(input(["IFT1015"]))).status, 503);
    offline = false;
  });
});

test("Catalogue : les requêtes simultanées partagent une récupération et le cache expire", async () => {
  let requests = 0;
  let time = 0;
  const service = new CatalogService({ now: () => time, cacheMs: 100, fetch: async (url) => {
    requests++;
    const data = new URL(url).pathname.endsWith("/courses") ?
      [{ id: "IFT1015", name: "Programmation 1", credits: 3, prerequisite_courses: [] }] :
      { courses: ["IFT1015"] };
    return { ok: true, json: async () => data };
  } });
  const [first, second] = await Promise.all([service.getCatalog("117510"), service.getCatalog("117510")]);
  assert.equal(first, second);
  assert.equal(requests, 2);
  await service.getCatalog("117510");
  assert.equal(requests, 2);
  time = 101;
  await service.getCatalog("117510");
  assert.equal(requests, 4);
});
