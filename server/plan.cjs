const {
  REFERENCE_SESSION, MAX_SESSION_CREDITS, difficultyLimits, SESSION_IDS,
  satisfiesPrerequisites, isOfferedInSession, schedulesOverlap
} = require("../pageweb/planning-rules.js");
const { PROGRAM_IDS } = require("./catalog.cjs");

const isObject = (value) => value && typeof value === "object" && !Array.isArray(value);
const isCode = (value) => typeof value === "string" && /^[A-Z0-9 -]{1,32}$/i.test(value);
const isCodeList = (value) => Array.isArray(value) && value.length <= 500 && value.every(isCode);

class PlanService {
  constructor(catalogService) {
    this.catalogService = catalogService;
  }

  validateInput(input) {
    return isObject(input) && PROGRAM_IDS.has(input.programId) &&
      SESSION_IDS.includes(input.sessionId) && ["add", "check"].includes(input.mode) &&
      Object.hasOwn(difficultyLimits, input.difficulty) &&
      isObject(input.sessionPlans) && SESSION_IDS.every((id) => isCodeList(input.sessionPlans[id])) &&
      isCodeList(input.completedCourses) && isObject(input.selectedSchedules) &&
      Object.entries(input.selectedSchedules).every(([code, schedule]) =>
        isCode(code) && typeof schedule === "string" && schedule.length <= 100);
  }

  eligibleCourses(input, courses) {
    const eligible = [...input.completedCourses];
    for (const id of SESSION_IDS.slice(0, SESSION_IDS.indexOf(input.sessionId))) {
      const admissible = input.sessionPlans[id].filter((code) => {
        const course = courses.get(code);
        return course && isOfferedInSession(course, id) && satisfiesPrerequisites(course, eligible);
      });
      eligible.push(...admissible);
    }
    return eligible;
  }

  async validate(input) {
    if (!this.validateInput(input)) return { status: 400, body: { valid: false, reason: "Données du plan invalides." } };
    const reject = (reason) => ({ status: 422, body: { valid: false, reason } });
    const { programId, sessionId, sessionPlans, selectedSchedules, completedCourses, mode, difficulty } = input;
    if (mode === "add" && sessionId === REFERENCE_SESSION) return reject("Choisissez une session future.");
    const plan = sessionPlans[sessionId];
    if (!plan.length) return { status: 200, body: { valid: true } };
    const catalog = await this.catalogService.getCatalog(programId);
    const courseMap = new Map(catalog.courses.map((course) => [course.code, course]));
    if (plan.some((code) => !courseMap.has(code))) return reject("Cours hors du programme.");
    const otherCodes = new Set([...completedCourses, ...SESSION_IDS
      .filter((id) => id !== sessionId).flatMap((id) => sessionPlans[id])]);
    if (new Set(plan).size !== plan.length || plan.some((code) => otherCodes.has(code))) {
      return reject("Déjà pris ou réussi.");
    }
    const courses = plan.map((code) => courseMap.get(code));
    if (courses.some((course) => !isOfferedInSession(course, sessionId))) return reject("Cours absent de cette session.");
    const eligible = this.eligibleCourses(input, courseMap);
    if (courses.some((course) => !course.prereqsKnown)) return reject("Préalables non disponibles.");
    if (courses.some((course) => !satisfiesPrerequisites(course, eligible))) return reject("Préalable manquant.");
    if (courses.reduce((sum, course) => sum + course.credits, 0) > MAX_SESSION_CREDITS) {
      return reject("Le plafond de 18 crédits est dépassé.");
    }
    if (mode === "add" && courses.length * 3 > difficultyLimits[difficulty]) {
      return reject("Limite de charge de cette session atteinte.");
    }
    const schedules = courses.map((course) =>
      Object.hasOwn(selectedSchedules, course.code) ? selectedSchedules[course.code] : course.schedules[0]);
    if (courses.some((course, index) => !course.schedules.includes(schedules[index]))) {
      return reject("Horaire non autorisé pour ce cours.");
    }
    if (schedules.some((first, i) => schedules.slice(i + 1).some((second) => schedulesOverlap(first, second)))) {
      return reject("Conflit d'horaire.");
    }
    return { status: 200, body: { valid: true } };
  }
}

module.exports = { PlanService };
