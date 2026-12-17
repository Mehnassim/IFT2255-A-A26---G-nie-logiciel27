const { demoSchedules, UNKNOWN_SCHEDULE } = require("../pageweb/planning-rules.js");

const PROGRAM_IDS = new Set(["117510", "119010", "106010"]);
const API_BASE_URL = "https://planifium-api.onrender.com/api/v1";

function getRequiredCourseCodes(program) {
  if (!program || typeof program !== "object") return new Set();

  const segmentEntries = Array.isArray(program.segments) ? program.segments : [];
  const segments = new Map(segmentEntries
    .filter((segment) => segment && typeof segment.id === "string")
    .map((segment) => [segment.id, segment]));
  const paths = Array.isArray(program.paths) ? program.paths : [];
  let segmentIds = [];

  if (paths.length) {
    const commonSegmentIds = paths
      .map((path) => Array.isArray(path?.segments) ? path.segments : [])
      .filter((ids) => ids.every((id) => typeof id === "string"));
    if (commonSegmentIds.length) {
      segmentIds = commonSegmentIds[0].filter((id) =>
        commonSegmentIds.every((ids) => ids.includes(id)));
    }
  } else if (segments.size === 1) {
    segmentIds = [...segments.keys()];
  }

  return new Set(segmentIds.flatMap((id) =>
    (segments.get(id)?.blocs || []).filter((bloc) =>
      bloc && bloc.type === "Obligatoire")
      .flatMap((bloc) => (Array.isArray(bloc.courses) ? bloc.courses : [])
        .map((course) => typeof course === "string" ? course : course?.id)
        .filter((code) => typeof code === "string"))));
}

class CatalogService {
  constructor({ fetch = globalThis.fetch, cacheMs = 5 * 60 * 1000, now = Date.now } = {}) {
    this.fetch = fetch;
    this.baseUrl = API_BASE_URL;
    this.cacheMs = cacheMs;
    this.now = now;
    this.cache = new Map();
    this.pending = new Map();
  }

  async getCatalog(programId) {
    if (!PROGRAM_IDS.has(programId)) throw new RangeError("Programme inconnu.");
    const cached = this.cache.get(programId);
    if (cached && cached.expiresAt > this.now()) return cached.catalog;
    if (this.pending.has(programId)) return this.pending.get(programId);
    const loading = this.loadCatalog(programId).then((catalog) => {
      this.cache.set(programId, { catalog, expiresAt: this.now() + this.cacheMs });
      return catalog;
    }).finally(() => this.pending.delete(programId));
    this.pending.set(programId, loading);
    return loading;
  }

  async fetchCourses(courseIds) {
    const batches = [];
    for (let index = 0; index < courseIds.length; index += 30) {
      batches.push(courseIds.slice(index, index + 30));
    }
    const results = await Promise.allSettled(batches.map(async (ids) => {
      const params = new URLSearchParams({ courses_sigle: ids.join(","), response_level: "full" });
      const response = await this.fetch(`${this.baseUrl}/courses?${params}`, { signal: AbortSignal.timeout(12000) });
      if (!response.ok) return [];
      const data = await response.json();
      return Array.isArray(data) ? data.filter((course) => ids.includes(course?.id)) : [];
    }));
    return new Map(results.flatMap((result) => result.status === "fulfilled"
      ? result.value.map((course) => [course.id, course])
      : []));
  }

  async loadCatalog(programId) {
    const programResponse = await this.fetch(`${this.baseUrl}/programs/${programId}?include_courses_detail=true`, { signal: AbortSignal.timeout(12000) });
    if (!programResponse.ok) throw new Error(`Le programme ${programId} est inaccessible.`);
    const program = await programResponse.json();
    const requiredCodes = getRequiredCourseCodes(program);
    const programCourseDetails = Array.isArray(program.courses)
      ? program.courses.filter((course) => course && typeof course === "object" && course.id)
      : [];
    const programCourseIds = Array.isArray(program.courses)
      ? [...new Set(program.courses.map((course) => typeof course === "string" ? course : course?.id).filter(Boolean))]
      : [];
    if (!programCourseIds.length) throw new Error("Le programme ne contient aucun cours.");
    const programCourses = await this.fetchCourses(programCourseIds);
    programCourseDetails.forEach((course) => {
      if (!programCourses.has(course.id)) programCourses.set(course.id, course);
    });
    if (!programCourses.size) throw new Error("L’API n’a retourné aucun cours pour ce programme.");
    const allCourses = new Map(programCourses);
    const attemptedPrerequisites = new Set();
    let pendingPrerequisites = [...new Set([...allCourses.values()]
      .flatMap((course) => course.prerequisite_courses || []))]
      .filter((id) => !allCourses.has(id));
    while (pendingPrerequisites.length) {
      pendingPrerequisites.forEach((id) => attemptedPrerequisites.add(id));
      const prerequisiteCourses = await this.fetchCourses(pendingPrerequisites);
      prerequisiteCourses.forEach((course) => allCourses.set(course.id, course));
      pendingPrerequisites = [...new Set([...prerequisiteCourses.values()]
        .flatMap((course) => course.prerequisite_courses || []))]
        .filter((id) => !allCourses.has(id) && !attemptedPrerequisites.has(id));
    }
    const mappedCourses = new Map();
    for (const course of allCourses.values()) {
      const credits = Number(course.credits);
      if (!/^[A-Z0-9 -]+$/i.test(course.id) || typeof course.name !== "string" ||
        course.credits == null || course.credits === "" || !Number.isFinite(credits) || credits < 0) continue;
      mappedCourses.set(course.id, {
        code: course.id,
        required: requiredCodes.has(course.id),
        name: course.name,
        prerequisiteRule: course.requirements?.prerequisites,
        prereqsKnown: Array.isArray(course.prerequisite_courses) || course.requirements?.status === "none",
        prereqs: Array.isArray(course.prerequisite_courses)
          ? course.prerequisite_courses.filter((code) => typeof code === "string" && /^[A-Z0-9 -]+$/i.test(code))
          : [],
        credits,
        schedules: demoSchedules[course.id] || [UNKNOWN_SCHEDULE],
        availableTerms: course.available_terms
      });
    }
    const courses = programCourseIds.map((code) => mappedCourses.get(code)).filter(Boolean)
      .sort((first, second) => Number(second.required) - Number(first.required));
    if (!courses.length) throw new Error("Aucun cours valide.");
    const partial = courses.some(({ prereqsKnown }) => !prereqsKnown) || courses.length < programCourseIds.length;
    return { programId, name: program.name, courses, relatedCourses: [...mappedCourses.values()], partial };
  }
}

module.exports = { CatalogService, PROGRAM_IDS, getRequiredCourseCodes };
