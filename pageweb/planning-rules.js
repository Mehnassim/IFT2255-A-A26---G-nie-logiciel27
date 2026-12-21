// Règles d'affichage et de prévalidation du navigateur (le backend Python valide à nouveau).
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.PlanningRules = factory();
})(globalThis, function () {
  const REFERENCE_SESSION = "automne-2026";
  const UNKNOWN_SCHEDULE = "Horaire non disponible";
  const MAX_SESSION_CREDITS = 18;
  const difficultyLimits = { light: 6, balanced: 12, intense: Infinity };
  const SESSION_IDS = ["automne-2026", "hiver-2027", "ete-2027", "automne-2027", "hiver-2028"];

  function satisfiesRule(rule, eligibleCodes) {
    function evaluate(rule) {
      if (!rule || typeof rule !== "object") return false;
      if (rule.type === "course") return eligibleCodes.includes(rule.id);
      if (!Array.isArray(rule.items)) return false;
      if (rule.type === "any") return rule.items.some(evaluate);
      if (rule.type === "all") return rule.items.every(evaluate);
      return false;
    }

    return evaluate(rule);
  }

  function satisfiesPrerequisites(course, eligibleCodes) {
    return course.prereqsKnown && (course.prerequisiteRule
      ? satisfiesRule(course.prerequisiteRule, eligibleCodes)
      : course.prereqs.every((code) => eligibleCodes.includes(code)));
  }

  function satisfiesCorequisites(course, eligibleCodes, plan) {
    return !course.corequisiteRule || satisfiesRule(course.corequisiteRule, [...eligibleCodes, ...plan, course.code]);
  }

  // Pour le classement uniquement : ignorer les alternatives déjà satisfaites.
  function pendingCodes(rule, codes, taken) {
    if (!rule) return codes || [];
    if (rule.type === "course") return [rule.id];
    if (!Array.isArray(rule.items)) return [];
    if (rule.type === "any" && satisfiesRule(rule, taken)) return [];
    return rule.items.flatMap((item) => pendingCodes(item, [], taken));
  }

  function coursePriorities(courses, taken) {
    // Graphe inverse : chaque préalable ou concomitant pointe vers les cours qui le demandent.
    const dependents = new Map();
    for (const { code } of courses) {
      if (!taken.includes(code)) dependents.set(code, new Set());
    }
    for (const course of courses) {
      if (!dependents.has(course.code)) continue;
      const prerequisites = pendingCodes(course.prerequisiteRule, course.prereqs, taken);
      const corequisites = pendingCodes(course.corequisiteRule, course.coreqs, taken);
      for (const code of [...prerequisites, ...corequisites]) {
        dependents.get(code)?.add(course.code);
      }
    }

    const scores = new Map();
    for (const start of dependents.keys()) {
      // Parcours en largeur. Un cours atteint par plusieurs chemins ne compte qu'une fois.
      const seen = new Set([start]);
      const queue = [start];
      for (let i = 0; i < queue.length; i++) {
        for (const next of dependents.get(queue[i])) {
          if (seen.has(next)) continue;
          seen.add(next);
          queue.push(next);
        }
      }
      scores.set(start, seen.size - 1);
    }
    return scores;
  }

  function describeRule(rule) {
    if (rule?.type === "course") return String(rule.id || "");
    if (!Array.isArray(rule?.items)) return "";
    return rule.items.map((item) => item?.type === "course" ? item.id : "(" + describeRule(item) + ")")
      .join(rule.type === "any" ? " ou " : " et ");
  }

  function isOfferedInSession(course, sessionId) {
    const season = { automne: "autumn", hiver: "winter", ete: "summer" }[sessionId.split("-")[0]];
    return course.availableTerms?.[season] !== false;
  }

  function getScheduleSlot(schedule) {
    const match = schedule?.match(/^(\S+) (\d+):(\d+)[–-](\d+):(\d+)$/);
    if (!match) return null;
    const [, day, startHour, startMinute, endHour, endMinute] = match;
    if (!["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"].includes(day) ||
      Number(startMinute) >= 60 || Number(endMinute) >= 60) return null;
    const start = Number(startHour) * 60 + Number(startMinute);
    const end = Number(endHour) * 60 + Number(endMinute);
    return start < end && end <= 1440 ? { day, start, end } : null;
  }

  function schedulesOverlap(firstSchedule, secondSchedule) {
    const firstSlot = getScheduleSlot(firstSchedule);
    const secondSlot = getScheduleSlot(secondSchedule);
    return firstSlot && secondSlot && firstSlot.day === secondSlot.day &&
      firstSlot.start < secondSlot.end && secondSlot.start < firstSlot.end;
  }

  return { REFERENCE_SESSION, UNKNOWN_SCHEDULE, MAX_SESSION_CREDITS, difficultyLimits, SESSION_IDS,
    satisfiesPrerequisites, satisfiesCorequisites, describeRule, coursePriorities, isOfferedInSession, getScheduleSlot, schedulesOverlap };
});
