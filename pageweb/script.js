let courses = [];
const catalogByCode = new Map();
const { REFERENCE_SESSION, UNKNOWN_SCHEDULE, MAX_SESSION_CREDITS, difficultyLimits,
  satisfiesPrerequisites, satisfiesCorequisites, describeRule, getScheduleSlot, schedulesOverlap } = PlanningRules;
let catalogLoad = 0;

const API_BASE_URL = "/api";
const PROGRAMS = {
  informatique: [{ id: "117510", name: "Baccalauréat en informatique (B. Sc.)" }],
  mathematiques: [{ id: "119010", name: "Baccalauréat en mathématiques (B. Sc.)" }],
  chimie: [{ id: "106010", name: "Baccalauréat en chimie (B. Sc.)" }]
};

const sessions = [
  { id: "automne-2026", label: "Automne 2026", note: "Session de référence" },
  { id: "hiver-2027", label: "Hiver 2027", note: "Session future — les cours ajoutés sont des intentions." },
  { id: "ete-2027", label: "Été 2027", note: "Session future — les cours ajoutés sont des intentions." },
  { id: "automne-2027", label: "Automne 2027", note: "Session future — les cours ajoutés sont des intentions." },
  { id: "hiver-2028", label: "Hiver 2028", note: "Session future — les cours ajoutés sont des intentions." }
];
const catalogActivities = {
  projects: [
    ["PROJ-INFO-01", "Projet intégrateur — application web", "Projet", "Date limite indicative : 15 janvier", "web"],
    ["PROJ-INFO-02", "Laboratoire de recherche étudiant", "Recherche", "Réponse indicative : 5 jours", "donnees"]
  ],
  jobs: [
    ["POSTE-01", "Auxiliaire d'enseignement — programmation", "Poste", "Candidature avant le 20 janvier"],
    ["POSTE-02", "Stage étudiant — analyse de données", "Poste", "Candidature avant le 1er février"]
  ]
};
const labels = { informatique: "informatique", mathematiques: "mathématiques", chimie: "chimie" };
let selectedField = "informatique";
let selectedProgramId = PROGRAMS.informatique[0].id;
let coursesLoading = true;
let selectedSession = "automne-2026";
let difficulty = "balanced";
let courseFilter = "all";
let catalogType = "courses";

const sessionPlans = { "automne-2026": [], "hiver-2027": [], "ete-2027": [], "automne-2027": [], "hiver-2028": [] };
// Utilisé uniquement pour migrer une ancienne sauvegarde vers SQLite.
const LEGACY_STORAGE_KEY = "mon-cheminement-plan";
let stateRevision = 0;
let stateReady = false;
let stateSaving = false;
const selectedSchedules = {};
const completedCourses = [];
const requestStatuses = {};
const interestSelect = document.querySelector("#interest-select");
const profileStatus = document.querySelector("#profile-status");
const planStatus = document.querySelector("#plan-status");
const PROJECTS_ACCEPTING_REQUESTS = new Set(["PROJ-INFO-01", "PROJ-INFO-02"]);
const REQUEST_LIFETIME_DAYS = 14;
const REMINDER_DAYS = 7;
const DAY_MS = 86400000;
const list = document.querySelector("#course-list");
const search = document.querySelector("#search");
const title = document.querySelector("#course-title");
const planList = document.querySelector("#plan-list");
const count = document.querySelector("#course-count");
const validation = document.querySelector("#validation");
const sessionSelect = document.querySelector("#session-select");
const sessionNote = document.querySelector("#session-note");
const sessionTotalInput = document.querySelector("#session-total");
const includeSummerInput = document.querySelector("#include-summer");
const availableCount = document.querySelector("#available-count");
const unavailableCount = document.querySelector("#unavailable-count");
const completedCoursesList = document.querySelector("#completed-courses");
const alertsList = document.querySelector("#alerts-list");
const scheduleAlert = document.querySelector("#schedule-alert");
const calendarStep = document.querySelector("#calendar-step");
const calendarTitle = document.querySelector("#calendar-title");
const calendarGrid = document.querySelector("#calendar-grid");
const viewRequestsButton = document.querySelector("#view-requests");
const requestsPanel = document.querySelector("#requests-panel");
const requestsList = document.querySelector("#requests-list");
const requestCount = document.querySelector("#request-count");
const domainStep = document.querySelector("#field-step");
const completedStep = document.querySelector("#completed-step");
const plannerStep = document.querySelector("#planner-step");
const apiStatus = document.querySelector("#api-status");
const programSelect = document.querySelector("#program-select");
const timelineLabel = document.querySelector("#timeline-label");
const timelineBar = document.querySelector("#timeline-bar");
const timelineStart = document.querySelector("#timeline-start");
const timelineEnd = document.querySelector("#timeline-end");
const timelineEvents = document.querySelector("#timeline-events");
const timelineDetail = document.querySelector("#timeline-detail");

function setApiStatus(message, state = "loading") {
  apiStatus.textContent = message;
  apiStatus.dataset.state = state;
}

function renderProgramOptions() {
  const options = PROGRAMS[selectedField].map((program) =>
    `<option value="${program.id}" ${program.id === selectedProgramId ? "selected" : ""}>${escapeHtml(program.name)}</option>`
  ).join("");
  programSelect.innerHTML = options;
  programSelect.disabled = false;
}

async function loadCoursesFromApi(programId = selectedProgramId) {
  const load = ++catalogLoad;
  courses = [];
  coursesLoading = true;
  setApiStatus("Chargement du catalogue Planifium…");
  programSelect.disabled = true;
  renderCourses();
  try {
    const response = await fetch(`${API_BASE_URL}/programs/${programId}/catalog`, { signal: AbortSignal.timeout(60000) });
    if (!response.ok) throw new Error("Le catalogue est inaccessible.");
    const catalog = await response.json();
    if (load !== catalogLoad) return;
    courses = catalog.courses;
    for (const course of [...catalog.relatedCourses, ...courses]) catalogByCode.set(course.code, course);
    if (!courses.length) throw new Error("Aucun cours valide.");
    coursesLoading = false;
    const option = PROGRAMS[selectedField].find(({ id }) => id === programId);
    if (option && typeof catalog.name === "string") option.name = catalog.name;
    const partial = catalog.partial;
    setApiStatus(`Programme chargé · ${courses.length} cours${partial ? " · Certaines fiches sont incomplètes" : ""}.`, "success");
    renderProgramOptions();
  } catch (error) {
    if (load !== catalogLoad) return;
    console.error("Impossible de charger le programme Planifium.", error);
    setApiStatus("Le catalogue Planifium est momentanément indisponible.", "error");
    programSelect.disabled = false;
  } finally {
    if (load === catalogLoad) {
      coursesLoading = false;
      render();
    }
  }
}

function showWorkflowStep(step) {
  [domainStep, completedStep, plannerStep, calendarStep].forEach((page) => {
    const active = page === step;
    page.hidden = !active;
    page.classList.toggle("active", active);
    page.setAttribute("aria-hidden", String(!active));
  });
}

function renderCalendar() {
  const session = sessions.find((item) => item.id === selectedSession);
  const days = ["Lun", "Mar", "Mer", "Jeu", "Ven"];
  const coursesByDay = Object.fromEntries(days.map((day) => [day, []]));
  const unscheduled = [];
  sessionPlans[selectedSession].map(getExportCourse).forEach((course) => {
    const slot = getScheduleSlot(course.schedule);
    if (slot && coursesByDay[slot.day]) coursesByDay[slot.day].push(course);
    else unscheduled.push(course);
  });
  calendarTitle.textContent = `Semaine de ${session.label}`;
  calendarGrid.innerHTML = days.map((day) => `<div class="calendar-day"><h3>${day}</h3><div class="calendar-events">${coursesByDay[day].length ? coursesByDay[day].map((course) => `<article class="calendar-event"><strong>${course.code}</strong><span>${escapeHtml(course.name)}</span><small>${course.schedule}</small></article>`).join("") : '<p class="calendar-empty">Aucun cours</p>'}</div></div>`).join("");
  if (unscheduled.length) calendarGrid.insertAdjacentHTML("beforeend", `<div class="calendar-unscheduled"><strong>Horaire non disponible</strong><span>${unscheduled.map((course) => course.code).join(", ")}</span></div>`);
}

function getAvailableCourses() {
  return courses;
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function getPlannedCourses(plan = sessionPlans[selectedSession]) {
  return plan.map((code) => catalogByCode.get(code) || {
    code, name: "Fiche indisponible", credits: 0, schedules: [UNKNOWN_SCHEDULE]
  });
}

function getCatalogItems() {
  if (catalogType === "courses") return getAvailableCourses();
  return catalogActivities[catalogType]
    .filter(([, , , , interest]) => !interestSelect.value || !interest || interestSelect.value === interest)
    .map(([code, name, type, detail]) => ({ code, name, schedules: [detail], type }));
}

function getSchedule(course) {
  return selectedSchedules[course.code] || course.schedules[0];
}

function getPlanMetrics(plan = sessionPlans[selectedSession]) {
  const selected = getPlannedCourses(plan);
  return {
    credits: selected.reduce((total, course) => total + course.credits, 0),
    hours: selected.length * 3
  };
}

function updatePlanningSettings() {
  const summerOption = sessionSelect.querySelector('option[value="ete-2027"]');
  const rawCount = Number(sessionTotalInput.value || 1);
  const sessionCount = Math.min(sessions.length, Math.max(1, Math.trunc(Number.isFinite(rawCount) ? rawCount : 1)));
  sessionTotalInput.value = String(sessionCount);
  let enabledSessions = 0;
  sessionSelect.querySelectorAll("option").forEach((option) => {
    const isSummer = option.value === "ete-2027";
    const canBeSelected = includeSummerInput.checked || !isSummer;
    option.disabled = !canBeSelected || enabledSessions >= sessionCount;
    if (canBeSelected && enabledSessions < sessionCount) enabledSessions += 1;
  });
  if (summerOption.disabled && selectedSession === "ete-2027") {
    selectedSession = "hiver-2027";
    sessionSelect.value = selectedSession;
  }
  if (sessionSelect.options[sessionSelect.selectedIndex].disabled) {
    const firstEnabled = Array.from(sessionSelect.options).find((option) => !option.disabled);
    selectedSession = firstEnabled.value;
    sessionSelect.value = selectedSession;
  }
}

function isPlanningClosed(sessionId = selectedSession) {
  return sessionId === REFERENCE_SESSION;
}

function getFirstFutureSession() {
  return sessions.find((session) => !isPlanningClosed(session.id));
}

function renderReferenceSessionAlert() {
  if (!isPlanningClosed()) {
    scheduleAlert.hidden = true;
    scheduleAlert.innerHTML = "";
    return;
  }
  const session = sessions.find((item) => item.id === selectedSession);
  const futureSession = getFirstFutureSession();
  scheduleAlert.hidden = false;
  scheduleAlert.innerHTML = `<strong>Session de référence — ${session.label}</strong>
    <span>Choisissez une session future pour planifier des intentions.</span>
    ${futureSession ? `<button type="button" id="go-future-session" data-session="${futureSession.id}">Aller à ${futureSession.label} →</button>` : ""}`;

  const futureButton = scheduleAlert.querySelector("#go-future-session");
  if (futureButton) {
    futureButton.addEventListener("click", async () => {
      const target = sessionSelect.querySelector(`option[value="${futureButton.dataset.session}"]`);
      if (target.disabled) {
        planStatus.textContent = "Augmentez le nombre de sessions à planifier pour accéder à cette session.";
        return;
      }
      if (!await savePlan({ selectedSession: target.value })) return;
      selectedSession = sessionSelect.value = target.value;
      render();
    });
  }
}

function earlierCourses(sessionId = selectedSession) {
  const currentIndex = sessions.findIndex((session) => session.id === sessionId);
  const eligible = [...completedCourses];
  if (!isFutureSession(sessionId)) return eligible;
  const programCourses = new Map(courses.map((course) => [course.code, course]));
  for (const { id } of sessions.slice(0, currentIndex)) {
    const earlier = sessionPlans[id].filter((code) => {
      const course = programCourses.get(code);
      return course && isOfferedInSession(course, id) && satisfiesPrerequisites(course, eligible);
    });
    eligible.push(...earlier.filter((code) => satisfiesCorequisites(programCourses.get(code), eligible, earlier)));
  }
  return eligible;
}

function isFutureSession(sessionId = selectedSession) {
  return sessions.findIndex(({ id }) => id === sessionId) > sessions.findIndex(({ id }) => id === REFERENCE_SESSION);
}

function plannedAnywhere(code) {
  return completedCourses.includes(code) || Object.values(sessionPlans).some((plan) => plan.includes(code));
}

function renderCompletedCourses() {
  const codes = new Set([...completedCourses, ...courses.flatMap((course) => [course.code, ...course.prereqs, ...(course.coreqs || [])])]);
  completedCoursesList.innerHTML = getPlannedCourses([...codes]).map((course) =>
    `<label class="completed-course"><input type="checkbox" data-completed-code="${course.code}" ${completedCourses.includes(course.code) ? "checked" : ""}><span><strong>${course.code}</strong> ${escapeHtml(course.name)}</span></label>`
  ).join("");
  completedCoursesList.querySelectorAll("[data-completed-code]").forEach((checkbox) => checkbox.addEventListener("change", async () => {
    const code = checkbox.dataset.completedCode;
    const next = checkbox.checked ? [...new Set([...completedCourses, code])] : completedCourses.filter((item) => item !== code);
    if (await savePlan({ completedCourses: next }, document.querySelector("#completed-status"))) {
      completedCourses.splice(0, completedCourses.length, ...next);
    }
    render();
  }));
}

const importantDates = [
    { date: "2026-09-01", label: "Rentrée du trimestre d’automne", type: "start" },
    { date: "2026-09-16", label: "Limite pour modifier ou annuler un choix de cours", type: "choice" },
    { date: "2026-09-30", label: "Journée nationale de la vérité et de la réconciliation", type: "holiday" },
    { date: "2026-10-12", label: "Congé universitaire — Action de grâce", type: "holiday" },
    { start: "2026-10-19", end: "2026-10-25", label: "Période d’activités libres", type: "period" },
    { date: "2026-11-06", label: "Limite pour l’abandon avec frais", type: "abandon" },
    { date: "2026-12-23", label: "Fin du trimestre d’automne", type: "end" },
    { start: "2026-12-24", end: "2027-01-04", label: "Congés universitaires — Fêtes de fin d’année", type: "holiday" },
    { date: "2027-01-07", label: "Rentrée du trimestre d’hiver", type: "start" },
    { date: "2027-01-22", label: "Limite pour modifier ou annuler un choix de cours", type: "choice" },
    { start: "2027-03-01", end: "2027-03-07", label: "Période d’activités libres", type: "period" },
    { date: "2027-03-12", label: "Limite pour l’abandon avec frais", type: "abandon" },
    { date: "2027-03-26", label: "Congé de Pâques", type: "holiday" },
    { date: "2027-03-29", label: "Congé de Pâques", type: "holiday" },
    { date: "2027-04-30", label: "Fin du trimestre d’hiver", type: "end" },
    { date: "2027-05-03", label: "Rentrée du trimestre d’été", type: "start" },
    { date: "2027-05-11", label: "Limite de choix de cours — session intensive", type: "choice" },
    { date: "2027-05-18", label: "Limite de choix de cours — session régulière", type: "choice" },
    { date: "2027-05-24", label: "Congé universitaire — Journée nationale des Patriotes", type: "holiday" },
    { date: "2027-06-04", label: "Limite d’abandon avec frais — session intensive", type: "abandon" },
    { date: "2027-06-23", label: "Fin du trimestre — session intensive", type: "end" },
    { date: "2027-06-24", label: "Congé universitaire — Fête nationale du Québec", type: "holiday" },
    { date: "2027-07-01", label: "Congé universitaire — Fête du Canada", type: "holiday" },
    { date: "2027-07-09", label: "Limite d’abandon avec frais — session régulière", type: "abandon" },
    { date: "2027-08-13", label: "Fin du trimestre — session régulière", type: "end" }
  ];

function renderTimeTimeline() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const formatDate = (date) => new Intl.DateTimeFormat("fr-CA", {
    day: "numeric",
    month: "short",
    year: "numeric"
  }).format(date);
  const parseDate = (value) => {
    const date = new Date(`${value}T00:00:00`);
    date.setHours(0, 0, 0, 0);
    return date;
  };



  const sessionRanges = {
    "automne-2026": { name: "Automne 2026", start: "2026-09-01", end: "2026-12-23" },
    "hiver-2027": { name: "Hiver 2027", start: "2027-01-07", end: "2027-04-30" },
    "ete-2027": { name: "Été 2027", start: "2027-05-03", end: "2027-08-13" },
    "automne-2027": { name: "Automne 2027", start: "2027-09-01", end: "2027-12-23" },
    "hiver-2028": { name: "Hiver 2028", start: "2028-01-06", end: "2028-04-28" }
  };
  const session = sessionRanges[selectedSession] || sessionRanges["automne-2026"];
  const start = parseDate(session.start);
  start.setDate(start.getDate() - 14);
  const end = parseDate(session.end);
  end.setDate(end.getDate() + 14);
  const totalMilliseconds = end.getTime() - start.getTime();

  timelineLabel.textContent = `${session.name} — du ${formatDate(start)} au ${formatDate(end)} · 2 semaines avant/après`;
  timelineStart.textContent = formatDate(start);
  timelineEnd.textContent = formatDate(end);
  timelineBar.innerHTML = '<div id="today-marker" class="today-marker"></div>';

  const weekCount = Math.max(1, Math.round(totalMilliseconds / (7 * 24 * 60 * 60 * 1000)));
  for (let week = 0; week < weekCount; week += 1) {
    const segment = document.createElement("span");
    segment.className = `timeline-week${week % 5 === 0 ? " major" : ""}`;
    timelineBar.appendChild(segment);
  }
  timelineBar.style.gridTemplateColumns = `repeat(${weekCount}, 1fr)`;

  const marker = timelineBar.querySelector("#today-marker");
  if (today >= start && today <= end) {
    const todayPosition = ((today.getTime() - start.getTime()) / totalMilliseconds) * 100;
    marker.style.left = `${todayPosition}%`;
    marker.hidden = false;
  } else {
    marker.hidden = true;
  }
  marker.setAttribute("aria-label", `Aujourd’hui : ${formatDate(today)}`);

  const visibleEvents = importantDates
    .map((event) => ({ ...event, eventDate: parseDate(event.date || event.start) }))
    .filter((event) => event.eventDate >= start && event.eventDate <= end);

  visibleEvents.forEach((event) => {
    if (event.type !== "choice" && event.type !== "abandon") return;
    const position = ((event.eventDate.getTime() - start.getTime()) / totalMilliseconds) * 100;
    const barMarker = document.createElement("span");
    barMarker.className = `timeline-bar-marker ${event.type}`;
    barMarker.style.left = `${position}%`;
    barMarker.title = `${event.label} — ${formatDate(event.eventDate)}`;
    timelineBar.appendChild(barMarker);
  });

  timelineEvents.innerHTML = visibleEvents.map((event) => {
    const position = ((event.eventDate.getTime() - start.getTime()) / totalMilliseconds) * 100;
    const dateLabel = event.end
      ? `${formatDate(event.eventDate)} – ${formatDate(parseDate(event.end))}`
      : formatDate(event.eventDate);
    return `<button type="button" class="timeline-event ${event.type}" data-event-label="${event.label}" data-event-date="${dateLabel}" style="left:${position}%" title="${event.label} — ${dateLabel}" aria-label="${event.label} — ${dateLabel}"><span></span></button>`;
  }).join("");

  timelineEvents.querySelectorAll(".timeline-event").forEach((button) => {
    button.addEventListener("click", () => {
      timelineEvents.querySelectorAll(".timeline-event").forEach((item) => item.classList.remove("active"));
      button.classList.add("active");
      timelineDetail.textContent = `${button.dataset.eventLabel} — ${button.dataset.eventDate}`;
    });
  });
}

function requestStatus(request, now = new Date()) {
  return now > new Date(request.deadline) ? "Expirée" : "En attente";
}

function renderAlerts(now = new Date()) {
  const alerts = ['<span class="alert-item info">Les choix des sessions futures sont des intentions et ne réservent pas de place.</span>'];
  Object.entries(requestStatuses).forEach(([code, request]) => {
    const remaining = new Date(request.deadline) - now;
    if (remaining < 0) alerts.push(`<span class="alert-item warning">${code} : demande simulée expirée.</span>`);
    else if (remaining <= REMINDER_DAYS * DAY_MS) alerts.push(`<span class="alert-item warning">${code} : la demande simulée arrive à échéance.</span>`);
  });
  const today = now.toISOString().slice(0, 10);
  const nextDeadlines = importantDates.filter((event) => ["choice", "abandon"].includes(event.type) && event.date >= today).slice(0, 2);
  for (const event of nextDeadlines) alerts.push(`<span class="alert-item info">${event.date} : ${event.label} (date indicative).</span>`);
  alertsList.innerHTML = alerts.join("");
}

function renderRequests(now = new Date()) {
  const requests = Object.entries(requestStatuses);
  requestCount.textContent = requests.length;
  viewRequestsButton.disabled = requests.length === 0;
  if (!requests.length) {
    requestsPanel.hidden = true;
    viewRequestsButton.setAttribute("aria-expanded", "false");
  }
  requestsList.innerHTML = requests.length ? requests.map(([code, request]) => {
    const project = catalogActivities.projects.find(([id]) => id === code);
    const date = new Date(request.deadline).toLocaleDateString("fr-CA");
    return `<div class="request-row"><span><strong>${code}</strong> ${project[1]}</span><small>${requestStatus(request, now)} · échéance simulée le ${date}</small></div>`;
  }).join("") : '<p class="empty-requests">Aucune demande simulée.</p>';
}

async function createRequest(code, now = new Date()) {
  if (!PROJECTS_ACCEPTING_REQUESTS.has(code) || requestStatuses[code]) return false;
  const request = {
    sentAt: now.toISOString(),
    deadline: new Date(now.getTime() + REQUEST_LIFETIME_DAYS * DAY_MS).toISOString()
  };
  if (!await savePlan({ requestStatuses: { ...requestStatuses, [code]: request } })) return false;
  requestStatuses[code] = request;
  render();
  return true;
}

function hasScheduleConflict(schedule, plan, code) {
  return getPlannedCourses(plan).some((course) =>
    course.code !== code && schedulesOverlap(schedule, getSchedule(course)));
}

function getCompatibleSchedule(course, plan, schedules = selectedSchedules) {
  return course.schedules.find((schedule) => getPlannedCourses(plan).every((planned) =>
    !schedulesOverlap(schedule, schedules[planned.code] || planned.schedules[0]))) || null;
}

function prerequisiteProblem(course, eligible) {
  if (!course.prereqsKnown) return "Préalables non disponibles";
  if (satisfiesPrerequisites(course, eligible)) return "";
  const missing = course.prereqs.filter((code) => !eligible.includes(code));
  const detail = course.prerequisiteRule ? describeRule(course.prerequisiteRule) : missing.join(" et ");
  return detail ? `Préalable manquant pour ${course.code} : ${detail}` : "Préalable manquant";
}

function corequisiteProblem(course, eligible, plan) {
  if (satisfiesCorequisites(course, eligible, plan)) return "";
  return `${course.code} — Concomitants requis avant ou pendant cette session : ${describeRule(course.corequisiteRule)}`;
}

function courseBlockReason(course, plan, schedules = selectedSchedules) {
  if (isPlanningClosed()) return "Choisissez une session future";
  if (plannedAnywhere(course.code)) return "Déjà pris ou réussi";
  if (!isOfferedInSession(course)) return "Cours absent de cette session";
  const eligible = earlierCourses();
  const problem = prerequisiteProblem(course, eligible) || corequisiteProblem(course, eligible, plan);
  if (problem) return problem;
  const { credits, hours } = getPlanMetrics(plan);
  if (credits + course.credits > MAX_SESSION_CREDITS) return "Le plafond de 18 crédits serait dépassé";
  if (hours + 3 > difficultyLimits[difficulty]) return "Limite de charge de cette session atteinte";
  if (!getCompatibleSchedule(course, plan, schedules)) return "Conflit d’horaire";
  return "";
}

function describePrerequisites(course) {
  if (course.collegePrereqs?.length) {
    return "Préalables collégiaux (non vérifiés) : " + course.collegePrereqs.join(" et ");
  }
  if (!course.prereqsKnown) return "Préalables non disponibles";
  if (course.prerequisiteRule) return "Préalables : " + describeRule(course.prerequisiteRule);
  return course.prereqs.length
    ? "Préalables : " + course.prereqs.join(" et ")
    : "Aucun préalable";
}

function isOfferedInSession(course, sessionId = selectedSession) {
  return PlanningRules.isOfferedInSession(course, sessionId);
}

async function updateSessionPlan(next, schedules = selectedSchedules) {
  const session = selectedSession;
  const nextSchedules = { ...schedules };
  if (!await savePlan({ sessionPlans: { ...sessionPlans, [session]: next }, selectedSchedules: nextSchedules }, planStatus)) return false;
  sessionPlans[session] = next;
  Object.keys(selectedSchedules).forEach((code) => delete selectedSchedules[code]);
  Object.assign(selectedSchedules, nextSchedules);
  return true;
}

// Le serveur vérifie les règles sur son propre catalogue avant la sauvegarde SQLite.
let planValidationPending = false;

function planSnapshot() {
  return {
    programId: selectedProgramId,
    sessionId: selectedSession,
    sessionPlans,
    selectedSchedules,
    completedCourses,
    difficulty
  };
}

async function validateOnServer(input) {
  const response = await fetch(`${API_BASE_URL}/plans/validate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
    signal: AbortSignal.timeout(60000)
  });
  const result = await response.json();
  if (!response.ok || result.valid !== true) {
    planStatus.textContent = result.reason || "La validation du plan a échoué.";
    return false;
  }
  return true;
}

async function commitValidatedPlan(next, schedules) {
  if (planValidationPending) return false;
  const snapshot = JSON.stringify(planSnapshot());
  const proposed = {
    ...JSON.parse(snapshot), mode: "add",
    sessionPlans: { ...sessionPlans, [selectedSession]: next },
    selectedSchedules: schedules
  };
  planValidationPending = true;
  planStatus.textContent = "Validation du plan par le serveur…";
  try {
    if (!await validateOnServer(proposed)) return false;
    if (JSON.stringify(planSnapshot()) !== snapshot) {
      planStatus.textContent = "Le plan ou le profil a changé. Réessayez.";
      return false;
    }
    return await updateSessionPlan(next, schedules);
  } catch (error) {
    planStatus.textContent = "Le serveur de validation est indisponible. Le plan est inchangé.";
    return false;
  } finally {
    planValidationPending = false;
  }
}

async function addCourse(course) {
  const plan = sessionPlans[selectedSession];
  const existingProblem = getPlanProblem(selectedSession, course.code);
  const reason = existingProblem || courseBlockReason(course, plan);
  if (reason) {
    planStatus.textContent = reason;
    return false;
  }
  const schedule = selectedSchedules[course.code] || getCompatibleSchedule(course, plan);
  if (!schedule || hasScheduleConflict(schedule, plan, course.code)) {
    planStatus.textContent = "Conflit d’horaire. Choisissez un autre créneau.";
    return false;
  }
  return commitValidatedPlan([...plan, course.code], { ...selectedSchedules, [course.code]: schedule });
}

async function fillPlan() {
  const problem = getPlanProblem();
  if (problem) {
    planStatus.textContent = problem;
    return;
  }
  const next = [...sessionPlans[selectedSession]];
  const schedules = { ...selectedSchedules };
  const catalog = getAvailableCourses();
  const earlier = earlierCourses();
  // Le bloc 01Y complète le cheminement, sans restreindre les ajouts manuels.
  const blockYLimit = 6;
  let blockYCredits = catalog.filter((item) => item.otherDiscipline && plannedAnywhere(item.code))
    .reduce((sum, item) => sum + item.credits, 0);
  while (next.length < catalog.length) {
    const scores = PlanningRules.coursePriorities(catalog, [...earlier, ...next]);
    const course = catalog.filter((item) => scores.has(item.code) &&
        (!item.otherDiscipline || blockYCredits + item.credits <= blockYLimit))
      .sort((a, b) => Number(a.otherDiscipline) - Number(b.otherDiscipline) ||
        scores.get(b.code) - scores.get(a.code) || Number(b.required) - Number(a.required))
      .find((item) => !courseBlockReason(item, next, schedules));
    if (!course) break;
    if (course.otherDiscipline) blockYCredits += course.credits;
    schedules[course.code] = getCompatibleSchedule(course, next, schedules);
    next.push(course.code);
  }
  if (next.length > sessionPlans[selectedSession].length) await commitValidatedPlan(next, schedules);
  render();
}

function renderCourses() {
  const query = search.value.toLowerCase().trim();
  const matches = (item) => `${item.code} ${item.name}`.toLowerCase().includes(query);
  if (catalogType !== "courses") {
    const items = getCatalogItems().filter(matches);
    list.innerHTML = items.length ? items.map((item) => {
      const request = requestStatuses[item.code];
      const action = request ? requestStatus(request) : "Simuler une demande";
      return `<article class="course-card"><div class="course-info"><div class="course-code">${item.type}</div><div class="course-name">${item.name}</div><div class="schedule">${item.schedules[0]}</div></div>
        ${PROJECTS_ACCEPTING_REQUESTS.has(item.code) ? `<button class="request-button" data-request-code="${item.code}" ${request ? "disabled" : ""}>${action}</button>` : ""}
      </article>`;
    }).join("") : '<div class="no-result">Aucune activité trouvée.</div>';
    list.querySelectorAll("[data-request-code]").forEach((button) => button.addEventListener("click", () => createRequest(button.dataset.requestCode)));
    availableCount.textContent = items.length;
    unavailableCount.textContent = 0;
    return;
  }
  if (coursesLoading || apiStatus.dataset.state === "error") {
    list.textContent = apiStatus.textContent;
    availableCount.textContent = unavailableCount.textContent = "0";
    return;
  }
  const plan = sessionPlans[selectedSession];
  const matching = getAvailableCourses().filter(matches).map((course) => ({ course, reason: courseBlockReason(course, plan) }));
  const available = matching.filter(({ reason }) => !reason);
  availableCount.textContent = available.length;
  unavailableCount.textContent = matching.length - available.length;
  const visible = query || courseFilter === "all" ? matching
    : courseFilter === "available" ? available : matching.filter(({ reason }) => reason);
  list.innerHTML = visible.length ? visible.map(({ course, reason }) => {
    const preferred = selectedSchedules[course.code] || getCompatibleSchedule(course, plan) || course.schedules[0];
    const options = course.schedules.map((schedule) => `<option ${preferred === schedule ? "selected" : ""}>${schedule}</option>`).join("");
    const plannedPrereqs = satisfiesPrerequisites(course, completedCourses) ? []
      : course.prereqs.filter((code) => !completedCourses.includes(code) && earlierCourses().includes(code));
    return `<article class="course-card ${reason ? "locked" : ""}">
      <div class="course-info"><div class="course-code">${course.code}</div><div class="course-name">${escapeHtml(course.name)}</div>
        <div>${course.credits} crédits${course.required ? " · Obligatoire (tronc commun)" : course.otherDiscipline ? " · Autres disciplines (bloc 01Y)" : ""}</div>
        <div class="prereq">${escapeHtml(describePrerequisites(course))}</div>
        ${plannedPrereqs.length ? `<div class="prereq">Préalables planifiés : ${plannedPrereqs.join(", ")}</div>` : ""}
        ${course.corequisiteRule && !reason.includes("Concomitants requis") ? `<div class="prereq">Concomitants : ${escapeHtml(describeRule(course.corequisiteRule))}</div>` : ""}
        ${reason ? `<div class="lock-note">${escapeHtml(reason)}</div>` : ""}
        <label class="schedule-picker">Horaire<select data-schedule-code="${course.code}">${options}</select></label>
      </div>
      <button class="add-button" data-code="${course.code}" ${reason ? "disabled" : ""} aria-label="Ajouter ${course.code}">${plan.includes(course.code) ? "✓" : "＋"}</button>
    </article>`;
  }).join("") : '<div class="no-result">Aucun cours trouvé.</div>';
  list.querySelectorAll(".add-button:not(:disabled)").forEach((button) => button.addEventListener("click", async () => {
    const course = getAvailableCourses().find(({ code }) => code === button.dataset.code);
    if (course && await addCourse(course)) render();
  }));
  list.querySelectorAll("[data-schedule-code]").forEach((select) => select.addEventListener("change", async () => {
    const code = select.dataset.scheduleCode;
    const owner = sessions.find(({ id }) => sessionPlans[id].includes(code));
    if (!owner) selectedSchedules[code] = select.value;
    else if (hasScheduleConflict(select.value, sessionPlans[owner.id], code)) planStatus.textContent = "Conflit d’horaire. Le créneau précédent est conservé.";
    else if (await savePlan({ selectedSchedules: { ...selectedSchedules, [code]: select.value } }, planStatus)) selectedSchedules[code] = select.value;
    render();
  }));
}

function renderPlan() {
  const currentPlan = sessionPlans[selectedSession];
  const selected = getPlannedCourses(currentPlan);
  count.textContent = `${selected.length} cours`;
  planList.innerHTML = selected.length ? selected.map((course) => `<div class="planned-course"><div><strong>${course.code}</strong><span>${escapeHtml(course.name)}</span><small>${getSchedule(course)}${isFutureSession() ? " · Intention" : ""}</small></div><button class="remove-button" data-code="${course.code}" aria-label="Retirer ${course.code}">×</button></div>`).join("") : '<div class="empty-state"><span>＋</span><p>Ajoutez des cours depuis la liste pour construire cette session.</p></div>';
  planList.querySelectorAll(".remove-button").forEach((button) => button.addEventListener("click", async () => {
    await removeCourse(button.dataset.code);
  }));
}

async function removeCourse(code) {
  if (isPlanningClosed()) {
    planStatus.textContent = "La session de référence est fermée.";
    return false;
  }
  const plan = sessionPlans[selectedSession];
  if (!plan.includes(code)) {
    planStatus.textContent = "Ce cours ne figure pas dans le plan.";
    return false;
  }
  const schedules = { ...selectedSchedules };
  delete schedules[code];
  if (!await updateSessionPlan(plan.filter((item) => item !== code), schedules)) return false;
  render();
  return true;
}

function getPlanProblem(sessionId = selectedSession, proposedCode = null) {
  const plan = sessionPlans[sessionId];
  if (!plan.length) return "";
  if (coursesLoading || apiStatus.dataset.state === "error") return "Validation en attente du catalogue.";
  const available = new Map(getAvailableCourses().map((course) => [course.code, course]));
  const outside = plan.filter((code) => !available.has(code));
  if (outside.length) return `Cours hors du programme : ${outside.join(", ")}.`;
  const unavailable = plan.filter((code) => !isOfferedInSession(available.get(code), sessionId));
  if (unavailable.length) return `Cours absents de cette session : ${unavailable.join(", ")}.`;
  const otherCodes = [...completedCourses, ...sessions.filter(({ id }) => id !== sessionId).flatMap(({ id }) => sessionPlans[id])];
  if (new Set(plan).size !== plan.length || plan.some((code) => otherCodes.includes(code))) return "Déjà pris ou réussi.";
  const eligibleCodes = earlierCourses(sessionId);
  // Un ajout peut rétablir un concomitant, mais pas un préalable de cette session.
  const concurrent = proposedCode ? [...plan, proposedCode] : plan;
  for (const code of plan) {
    const course = available.get(code);
    const problem = prerequisiteProblem(course, eligibleCodes) || corequisiteProblem(course, eligibleCodes, concurrent);
    if (problem) return problem;
  }
  if (getPlanMetrics(plan).credits > MAX_SESSION_CREDITS) return "Le plafond de 18 crédits est dépassé.";
  const conflicts = getPlannedCourses(plan).filter((course) => hasScheduleConflict(getSchedule(course), plan, course.code));
  if (conflicts.length) return `Conflit d’horaire : ${conflicts.map(({ code }) => code).join(", ")}.`;
  return "";
}

function renderValidation() {
  const { credits, hours } = getPlanMetrics();
  const problem = getPlanProblem();
  document.querySelector("#constraint-summary").textContent = `${credits} / ${MAX_SESSION_CREDITS} crédits · ${hours} h / semaine`;
  document.querySelector("#constraints").classList.toggle("over-limit", credits > MAX_SESSION_CREDITS || hours > 18);
  const populated = sessionPlans[selectedSession].length > 0;
  validation.className = `validation ${problem ? "invalid" : populated ? "valid" : "neutral"}`;
  const icon = problem ? "!" : populated ? "✓" : "i";
  const label = problem ? "Plan à vérifier" : populated ? "Session conforme" : "Vérification du plan";
  const detail = problem || (populated ? "Vérifié selon les données disponibles." : "Ajoutez un cours pour commencer.");
  validation.innerHTML = `<span class="validation-icon">${icon}</span><div><strong>${label}</strong><p>${escapeHtml(detail)}</p></div>`;
}

function render() {
  title.textContent = `Cours de ${labels[selectedField]}`;
  const session = sessions.find((item) => item.id === selectedSession);
  sessionNote.textContent = session.note;
  renderCourses();
  renderCompletedCourses();
  renderPlan();
  renderValidation();
  renderAlerts();
  renderReferenceSessionAlert();
  renderTimeTimeline();
  renderRequests();
  renderCalendar();
}

function getExportCourse(code) {
  const course = catalogByCode.get(code);
  if (!course) return { code, name: "Fiche indisponible", schedule: UNKNOWN_SCHEDULE };
  return { code, name: course.name, schedule: getSchedule(course), credits: course.credits };
}

function serializeState(overrides = {}) {
  return {
    sessionPlans,
    selectedSchedules,
    completedCourses,
    requestStatuses,
    selectedField,
    selectedProgramId,
    selectedSession,
    difficulty,
    sessionTotal: Number(sessionTotalInput.value || 1),
    includeSummer: includeSummerInput.checked,
    interest: interestSelect.value,
    ...overrides
  };
}

async function writeState(method, path, state) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method, headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ revision: stateRevision, ...(state ? { state } : {}) }),
    signal: AbortSignal.timeout(60000)
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.reason || "Stockage indisponible.");
  stateRevision = result.revision;
}

async function savePlan(overrides = {}, status = planStatus) {
  const message = status === planStatus
    ? "La modification du plan n'a pas été enregistrée."
    : "La modification du profil n'a pas été enregistrée.";
  if (!stateReady || stateSaving) {
    status.textContent = message + " Rechargez la page ou attendez la sauvegarde en cours.";
    return false;
  }
  stateSaving = true;
  try {
    await writeState("PUT", "/state", serializeState(overrides));
    profileStatus.textContent = "";
    document.querySelector("#completed-status").textContent = "";
    planStatus.textContent = "";
    return true;
  } catch (error) {
    status.textContent = message + " " + error.message;
    return false;
  } finally {
    stateSaving = false;
  }
}

async function loadState() {
  try {
    const response = await fetch(`${API_BASE_URL}/state`, { signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error("Stockage indisponible.");
    const result = await response.json();
    stateRevision = result.revision;
    if (result.state) {
      restorePlan(result.state);
    } else if (stateRevision === 0) {
      // Si une ancienne version du projet a enregistré un plan dans ce
      // navigateur, le transférer une seule fois, sans l'effacer avant succès.
      let legacy = null;
      try { legacy = JSON.parse(localStorage.getItem(LEGACY_STORAGE_KEY)); } catch {}
      if (legacy && typeof legacy === "object") {
        restorePlan(legacy);
        await writeState("POST", "/state/import", serializeState());
        try { localStorage.removeItem(LEGACY_STORAGE_KEY); } catch {}
      }
    }
    stateReady = true;
  } catch (error) {
    profileStatus.textContent = planStatus.textContent = "Le stockage SQLite est indisponible. Rechargez la page avant de modifier le plan.";
  }
}

function restorePlan(saved) {
  if (!saved || typeof saved !== "object") return;
  interestSelect.value = ["web", "donnees"].includes(saved.interest) ? saved.interest : "";

  const readCourseCodes = (codes) => Array.isArray(codes)
    ? [...new Set(codes.filter((code) => typeof code === "string" && /^[a-z0-9 -]+$/i.test(code)))]
    : [];
  sessions.forEach(({ id }) => {
    sessionPlans[id] = readCourseCodes(saved.sessionPlans?.[id]);
  });
  completedCourses.push(...readCourseCodes(saved.completedCourses));
  Object.entries(saved.selectedSchedules || {}).forEach(([code, schedule]) => {
    if (/^[a-z0-9 -]+$/i.test(code) && typeof schedule === "string" &&
        (getScheduleSlot(schedule) || schedule === UNKNOWN_SCHEDULE)) selectedSchedules[code] = schedule;
  });
  Object.entries(saved.requestStatuses || {}).forEach(([code, request]) => {
    if (PROJECTS_ACCEPTING_REQUESTS.has(code) && request && Number.isFinite(Date.parse(request.deadline)) &&
        Number.isFinite(Date.parse(request.sentAt))) requestStatuses[code] = request;
  });

  if (Object.hasOwn(PROGRAMS, saved.selectedField)) selectedField = saved.selectedField;
  const programs = PROGRAMS[selectedField];
  selectedProgramId = programs.find((program) => program.id === saved.selectedProgramId)?.id || programs[0].id;
  if (Object.hasOwn(sessionPlans, saved.selectedSession)) selectedSession = saved.selectedSession;
  if (Object.hasOwn(difficultyLimits, saved.difficulty)) difficulty = saved.difficulty;
  if (saved.sessionTotal > 0 && Number.isFinite(saved.sessionTotal)) sessionTotalInput.value = saved.sessionTotal;
  includeSummerInput.checked = saved.includeSummer === true;
  sessionSelect.value = selectedSession;
  updatePlanningSettings();
  document.querySelectorAll(".field-option").forEach((option) => option.classList.toggle("selected", option.dataset.field === selectedField));
  document.querySelectorAll(".difficulty-option").forEach((option) => option.classList.toggle("selected", option.dataset.difficulty === difficulty));
}

function downloadPlan() {
  const savedPlan = {
    exportedAt: new Date().toISOString(),
    field: {
      id: selectedField,
      name: labels[selectedField]
    },
    programId: selectedProgramId,
    interest: interestSelect.value,
    completedCourses: completedCourses.map(getExportCourse),
    sessions: sessions.map((session) => ({
      id: session.id,
      name: session.label,
      status: isFutureSession(session.id) ? "Intention" : "Plan",
      courses: sessionPlans[session.id].map(getExportCourse)
    })),
    settings: {
      sessionsToPlan: Number(sessionTotalInput.value || 1),
      includeSummer: includeSummerInput.checked,
      selectedSession,
      difficulty
    }
  };
  const file = new Blob([JSON.stringify(savedPlan, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = `mon-cheminement-${selectedField}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

async function changeProgram(field, programId) {
  if (!await savePlan({ selectedField: field, selectedProgramId: programId }, profileStatus)) {
    renderProgramOptions();
    return;
  }
  selectedField = field;
  selectedProgramId = programId;
  document.querySelectorAll(".field-option").forEach((option) =>
    option.classList.toggle("selected", option.dataset.field === field));
  search.value = "";
  renderProgramOptions();
  await loadCoursesFromApi();
}

document.querySelectorAll(".field-option").forEach((button) => button.addEventListener("click", () => {
  const field = button.dataset.field;
  changeProgram(field, PROGRAMS[field][0].id);
}));
programSelect.addEventListener("change", () => changeProgram(selectedField, programSelect.value));

let savedInterest = interestSelect.value;
interestSelect.addEventListener("change", async () => {
  const interest = interestSelect.value;
  if (await savePlan({ interest }, profileStatus)) savedInterest = interestSelect.value = interest;
  else interestSelect.value = savedInterest;
  renderCourses();
});
document.querySelector("#to-completed").addEventListener("click", () => showWorkflowStep(completedStep));
document.querySelector("#back-to-domain").addEventListener("click", () => showWorkflowStep(domainStep));
document.querySelector("#edit-profile").addEventListener("click", () => showWorkflowStep(domainStep));
document.querySelector("#deadline-alerts").addEventListener("toggle", () => renderAlerts());
document.querySelector("#to-planner").addEventListener("click", () => showWorkflowStep(plannerStep));
document.querySelector("#view-calendar").addEventListener("click", () => {
  renderCalendar();
  showWorkflowStep(calendarStep);
});
document.querySelector("#back-to-planner").addEventListener("click", () => showWorkflowStep(plannerStep));
viewRequestsButton.addEventListener("click", () => {
  renderRequests();
  requestsPanel.hidden = !requestsPanel.hidden;
  viewRequestsButton.setAttribute("aria-expanded", String(!requestsPanel.hidden));
});
sessionSelect.addEventListener("change", async () => {
  const session = sessionSelect.value;
  if (await savePlan({ selectedSession: session })) selectedSession = sessionSelect.value = session;
  else sessionSelect.value = selectedSession;
  render();
});
document.querySelectorAll(".difficulty-option").forEach((button) => button.addEventListener("click", async () => {
  if (!await savePlan({ difficulty: button.dataset.difficulty })) return;
  difficulty = button.dataset.difficulty;
  document.querySelectorAll(".difficulty-option").forEach((option) => option.classList.toggle("selected", option === button));
  render();
}));
let savedSessionTotal = sessionTotalInput.value;
let savedIncludeSummer = includeSummerInput.checked;
async function refreshFromPlanningSettings() {
  const previousSession = selectedSession;
  updatePlanningSettings();
  if (await savePlan()) {
    savedSessionTotal = sessionTotalInput.value;
    savedIncludeSummer = includeSummerInput.checked;
  } else {
    selectedSession = previousSession;
    sessionSelect.value = previousSession;
    sessionTotalInput.value = savedSessionTotal;
    includeSummerInput.checked = savedIncludeSummer;
    updatePlanningSettings();
  }
  render();
}
document.querySelector("#fill-plan").addEventListener("click", fillPlan);
sessionTotalInput.addEventListener("change", refreshFromPlanningSettings);
includeSummerInput.addEventListener("change", refreshFromPlanningSettings);
document.querySelectorAll(".catalog-tab").forEach((button) => button.addEventListener("click", () => {
  catalogType = button.dataset.catalog;
  document.querySelectorAll(".catalog-tab").forEach((tab) => tab.classList.toggle("active", tab === button));
  renderCourses();
}));
search.addEventListener("input", renderCourses);
document.querySelectorAll(".course-tab").forEach((button) => button.addEventListener("click", () => {
  courseFilter = button.dataset.courseFilter;
  document.querySelectorAll(".course-tab").forEach((tab) => {
    const active = tab === button;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  });
  renderCourses();
}));
async function verifyCurrentPlan() {
  const problem = getPlanProblem();
  if (problem) { planStatus.textContent = problem; return false; }
  if (!sessionPlans[selectedSession].length) {
    planStatus.textContent = "Ajoutez un cours pour vérifier le plan.";
    return false;
  }
  if (planValidationPending || stateSaving) return false;
  const snapshot = JSON.stringify(planSnapshot());
  planValidationPending = true;
  try {
    if (!await validateOnServer({ ...JSON.parse(snapshot), mode: "check" })) return false;
    if (JSON.stringify(planSnapshot()) !== snapshot) {
      planStatus.textContent = "Le plan a changé. Réessayez.";
      return false;
    }
    planStatus.textContent = "Le serveur confirme que la session est conforme.";
    return true;
  } catch {
    planStatus.textContent = "Le serveur de validation est indisponible.";
    return false;
  } finally {
    planValidationPending = false;
  }
}

document.querySelector("#verify-plan").addEventListener("click", verifyCurrentPlan);
document.querySelector("#save-plan").addEventListener("click", async () => {
  for (const session of sessions) {
    const problem = getPlanProblem(session.id);
    if (problem) {
      planStatus.textContent = `${session.label} · ${problem}`;
      return;
    }
  }
  if (planValidationPending) return;
  const snapshot = JSON.stringify(planSnapshot());
  planValidationPending = true;
  planStatus.textContent = "Validation du plan par le serveur…";
  try {
    for (const session of sessions) {
      if (!sessionPlans[session.id].length) continue;
      if (!await validateOnServer({ ...JSON.parse(snapshot), sessionId: session.id, mode: "check" })) return;
    }
    if (JSON.stringify(planSnapshot()) !== snapshot) {
      planStatus.textContent = "Le plan ou le profil a changé. Réessayez.";
      return;
    }
    downloadPlan();
    planStatus.textContent = "Fichier JSON téléchargé.";
  } catch {
    planStatus.textContent = "Le serveur de validation est indisponible. Le plan est inchangé.";
  } finally {
    planValidationPending = false;
  }
});
document.querySelector("#reset-plan").addEventListener("click", async () => {
  if (!stateReady || stateSaving || planValidationPending) return;
  stateSaving = true;
  try {
    await writeState("DELETE", "/state");
    try { localStorage.removeItem(LEGACY_STORAGE_KEY); } catch {}
  } catch (error) {
    planStatus.textContent = "Impossible de supprimer le plan enregistré. " + error.message;
    return;
  } finally {
    stateSaving = false;
  }
  Object.keys(sessionPlans).forEach((sessionId) => {
    sessionPlans[sessionId].length = 0;
  });
  Object.keys(selectedSchedules).forEach((code) => delete selectedSchedules[code]);
  completedCourses.length = 0;
  Object.keys(requestStatuses).forEach((code) => delete requestStatuses[code]);
  selectedSession = "automne-2026";
  selectedField = "informatique";
  selectedProgramId = PROGRAMS.informatique[0].id;
  difficulty = "balanced";
  courseFilter = "all";
  catalogType = "courses";
  sessionTotalInput.value = "3";
  includeSummerInput.checked = false;
  savedSessionTotal = sessionTotalInput.value;
  savedIncludeSummer = false;
  savedInterest = interestSelect.value = "";
  profileStatus.textContent = planStatus.textContent = "";
  document.querySelector("#completed-status").textContent = "";
  sessionSelect.value = selectedSession;
  search.value = "";
  document.querySelectorAll(".field-option").forEach((option) => option.classList.toggle("selected", option.dataset.field === selectedField));
  renderProgramOptions();
  showWorkflowStep(domainStep);
  document.querySelectorAll(".difficulty-option").forEach((option) => option.classList.toggle("selected", option.dataset.difficulty === difficulty));
  document.querySelectorAll(".course-tab").forEach((tab) => {
    const active = tab.dataset.courseFilter === courseFilter;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  });
  document.querySelectorAll(".catalog-tab").forEach((tab) => tab.classList.toggle("active", tab.dataset.catalog === catalogType));
  updatePlanningSettings();
  loadCoursesFromApi();
});
async function initialize() {
  await loadState();
  savedInterest = interestSelect.value;
  savedSessionTotal = sessionTotalInput.value;
  savedIncludeSummer = includeSummerInput.checked;
  renderProgramOptions();
  render();
  showWorkflowStep(domainStep);
  await loadCoursesFromApi();
}
const initialization = initialize();
window.addEventListener("focus", () => {
  renderAlerts();
  renderRequests();
  if (catalogType !== "courses") renderCourses();
});
