// Règles pures communes au navigateur et à l'API REST.
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.PlanningRules = factory();
})(globalThis, function () {
  const REFERENCE_SESSION = "automne-2026";
  const UNKNOWN_SCHEDULE = "Horaire non disponible";
  const MAX_SESSION_CREDITS = 18;
  const difficultyLimits = { light: 6, balanced: 12, intense: Infinity };
  const SESSION_IDS = ["automne-2026", "hiver-2027", "ete-2027", "automne-2027", "hiver-2028"];

  const demoSchedules = {
    IFT1005: ["Lun 13:00–16:00", "Mer 09:00–12:00"],
    IFT1015: ["Mar 09:00–12:00", "Jeu 13:00–16:00"],
    IFT1025: ["Jeu 09:00–12:00", "Ven 13:00–16:00"],
    IFT2255: ["Mar 09:00–12:00", "Mer 18:00–21:00"],
    IFT1065: ["Mer 13:00–16:00", "Ven 09:00–12:00"],
    IFT1215: ["Jeu 13:00–16:00", "Lun 09:00–12:00"],
    IFT1227: ["Mer 13:00–16:00", "Ven 13:00–16:00"],
    IFT2015: ["Ven 09:00–12:00", "Mar 18:00–21:00"],
    IFT2245: ["Jeu 13:00–16:00", "Lun 18:00–21:00"],
    IFT3275: ["Lun 13:00–16:00", "Jeu 09:00–12:00"],
    IFT3325: ["Ven 09:00–12:00", "Mer 18:00–21:00"],
    IFT3913: ["Lun 13:00–16:00", "Jeu 18:00–21:00"]
  };

  function satisfiesPrerequisites(course, eligibleCodes) {
    function evaluate(rule) {
      if (!rule || typeof rule !== "object") return false;
      if (rule.type === "course") return eligibleCodes.includes(rule.id);
      if (!Array.isArray(rule.items)) return false;
      if (rule.type === "any") return rule.items.some(evaluate);
      if (rule.type === "all") return rule.items.every(evaluate);
      return false;
    }

    return course.prereqsKnown && (course.prerequisiteRule
      ? evaluate(course.prerequisiteRule)
      : course.prereqs.every((code) => eligibleCodes.includes(code)));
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
    demoSchedules, satisfiesPrerequisites, isOfferedInSession, getScheduleSlot, schedulesOverlap };
});
