let courses = [];

const API_BASE_URL = "https://planifium-api.onrender.com/api/v1";
const PROGRAMS = {
  informatique: [{ id: "117510", name: "Baccalauréat en informatique (B. Sc.)" }],
  mathematiques: [{ id: "119010", name: "Baccalauréat en mathématiques (B. Sc.)" }],
  chimie: [{ id: "106010", name: "Baccalauréat en chimie (B. Sc.)" }]
};

const sessions = [
  { id: "automne-2026", label: "Automne 2026", note: "Session précédente — les cours choisis sont considérés comme complétés.", past: true },
  { id: "hiver-2027", label: "Hiver 2027", note: "Session actuelle — les cours ajoutés ici seront conservés.", past: false },
  { id: "ete-2027", label: "Été 2027", note: "Session future — les préalables complétés avant cette session sont disponibles.", past: false },
  { id: "automne-2027", label: "Automne 2027", note: "Session future — vous pouvez planifier jusqu’à un an à l’avance.", past: false },
  { id: "hiver-2028", label: "Hiver 2028", note: "Session future — vous pouvez planifier jusqu’à un an à l’avance.", past: false }
];
const courseDetails = {
  IFT1005: { credits: 3, seats: "libre", schedules: ["Lun 13:00–16:00", "Mer 09:00–12:00"] },
  IFT1015: { credits: 3, seats: "libre", schedules: ["Mar 09:00–12:00", "Jeu 13:00–16:00"] },
  IFT1025: { credits: 3, seats: "pleine", schedules: ["Jeu 09:00–12:00", "Ven 13:00–16:00"] },
  IFT2255: { credits: 3, seats: "libre", schedules: ["Mar 09:00–12:00", "Mer 18:00–21:00"] },
  IFT1065: { credits: 3, seats: "libre", schedules: ["Mer 13:00–16:00", "Ven 09:00–12:00"] },
  IFT1215: { credits: 3, seats: "pleine", schedules: ["Jeu 13:00–16:00", "Lun 09:00–12:00"] },
  IFT1227: { credits: 3, seats: "libre", schedules: ["Mer 13:00–16:00", "Ven 13:00–16:00"] },
  IFT2015: { credits: 3, seats: "libre", schedules: ["Ven 09:00–12:00", "Mar 18:00–21:00"] },
  IFT2245: { credits: 3, seats: "libre", schedules: ["Jeu 13:00–16:00", "Lun 18:00–21:00"] },
  IFT3275: { credits: 3, seats: "libre", schedules: ["Lun 13:00–16:00", "Jeu 09:00–12:00"] },
  IFT3325: { credits: 3, seats: "pleine", schedules: ["Ven 09:00–12:00", "Mer 18:00–21:00"] },
  IFT3913: { credits: 3, seats: "libre", schedules: ["Lun 13:00–16:00", "Jeu 18:00–21:00"] }
};
const catalogActivities = {
  projects: [
    ["PROJ-INFO-01", "Projet intégrateur — application web", "Projet", "Date limite : 15 janvier"],
    ["PROJ-INFO-02", "Laboratoire de recherche étudiant", "Recherche", "Réponse indicative : 5 jours"]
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
let courseFilter = "available";
let catalogType = "courses";

const registrationDeadlines = {
  "automne-2026": "2026-09-16",
  "hiver-2027": "2027-01-22",
  "ete-2027": "2027-05-18"
};
const sessionPlans = { "automne-2026": [], "hiver-2027": [], "ete-2027": [], "automne-2027": [], "hiver-2028": [] };
const PLAN_STORAGE_KEY = "mon-cheminement-plan";
const selectedSchedules = {};
const completedCourses = [];
const requestStatuses = {};
const list = document.querySelector("#course-list");
const search = document.querySelector("#search");
const title = document.querySelector("#course-title");
const planList = document.querySelector("#plan-list");
const count = document.querySelector("#course-count");
const validation = document.querySelector("#validation");
const sessionSelect = document.querySelector("#session-select");
const sessionNote = document.querySelector("#session-note");
const difficultyLimits = { light: 6, balanced: 12, intense: Infinity };
const MAX_SESSION_CREDITS = 18;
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
const todayMarker = document.querySelector("#today-marker");
const timelineEvents = document.querySelector("#timeline-events");
const timelineDetail = document.querySelector("#timeline-detail");

function setApiStatus(message, state = "loading") {
  apiStatus.textContent = message;
  apiStatus.dataset.state = state;
}

async function fetchCourses(courseIds) {
  const coursesById = new Map();
  const results = await Promise.allSettled(courseIds.map(async (courseId) => {
    const params = new URLSearchParams({
      courses_sigle: courseId,
      response_level: "full"
    });
    const response = await fetch(`${API_BASE_URL}/courses?${params}`);
    if (!response.ok) return null;
    const data = await response.json();
    if (!Array.isArray(data)) return null;
    return data.find((course) => course.id === courseId) || null;
  }));
  results.forEach((result) => {
    if (result.status === "fulfilled" && result.value) {
      coursesById.set(result.value.id, result.value);
    }
  });
  return coursesById;
}

async function loadPrograms() {
  const programs = await Promise.all(Object.values(PROGRAMS).flat().map(async (program) => {
    const response = await fetch(`${API_BASE_URL}/programs/${program.id}`);
    if (!response.ok) throw new Error(`Le programme ${program.id} est inaccessible.`);
    return response.json();
  }));
  programs.forEach((program) => {
    const field = Object.keys(PROGRAMS).find((key) => PROGRAMS[key].some((item) => item.id === program.id));
    const option = PROGRAMS[field].find((item) => item.id === program.id);
    option.name = program.name;
  });
  renderProgramOptions();
}

function renderProgramOptions() {
  const options = PROGRAMS[selectedField].map((program) =>
    `<option value="${program.id}" ${program.id === selectedProgramId ? "selected" : ""}>${program.name}</option>`
  ).join("");
  programSelect.innerHTML = options;
  programSelect.disabled = false;
}

async function loadCoursesFromApi(programId = selectedProgramId) {
  coursesLoading = true;
  setApiStatus("Chargement du catalogue Planifium…");
  programSelect.disabled = true;
  renderCourses();
  try {
    const programResponse = await fetch(`${API_BASE_URL}/programs/${programId}?include_courses_detail=true`);
    if (!programResponse.ok) throw new Error(`Le programme ${programId} est inaccessible.`);
    const program = await programResponse.json();
    const programCourseDetails = Array.isArray(program.courses)
      ? program.courses.filter((course) => course && typeof course === "object" && course.id)
      : [];
    const programCourseIds = Array.isArray(program.courses)
      ? program.courses.map((course) => course.id || course).filter(Boolean)
      : [];
    if (!programCourseIds.length) throw new Error("Le programme ne contient aucun cours.");
    const programCourses = await fetchCourses(programCourseIds);
    programCourseDetails.forEach((course) => {
      if (!programCourses.has(course.id)) programCourses.set(course.id, course);
    });
    if (!programCourses.size) throw new Error("L’API n’a retourné aucun cours pour ce programme.");
    const allCourses = new Map(programCourses);
    let pendingPrerequisites = [...new Set([...allCourses.values()]
      .flatMap((course) => course.prerequisite_courses || []))]
      .filter((id) => !allCourses.has(id));
    while (pendingPrerequisites.length) {
      const prerequisiteCourses = await fetchCourses(pendingPrerequisites);
      prerequisiteCourses.forEach((course) => allCourses.set(course.id, course));
      pendingPrerequisites = [...new Set([...prerequisiteCourses.values()]
        .flatMap((course) => course.prerequisite_courses || []))]
        .filter((id) => !allCourses.has(id));
    }
    courses = [...allCourses.values()].map((course) => ({
        field: selectedField,
        code: course.id,
        name: course.name,
        prerequis: course.prerequisite_courses || [],
        credits: Number(course.credits) || 3,
        schedules: courseDetails[course.id]?.schedules || ["Horaire à confirmer"],
        availableTerms: course.available_terms
      }));
    setApiStatus(`Programme chargé · ${courses.length} cours disponibles.`, "success");
    renderProgramOptions();
    render();
  } catch (error) {
    console.error("Impossible de charger le programme Planifium.", error);
    setApiStatus("Le catalogue Planifium est momentanément indisponible.", "error");
    programSelect.disabled = false;
  } finally {
    coursesLoading = false;
    renderCourses();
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
  calendarGrid.innerHTML = days.map((day) => `<div class="calendar-day"><h3>${day}</h3><div class="calendar-events">${coursesByDay[day].length ? coursesByDay[day].map((course) => `<article class="calendar-event"><strong>${course.code}</strong><span>${course.name}</span><small>${course.schedule}</small></article>`).join("") : '<p class="calendar-empty">Aucun cours</p>'}</div></div>`).join("");
  if (unscheduled.length) calendarGrid.insertAdjacentHTML("beforeend", `<div class="calendar-unscheduled"><strong>Horaire à confirmer</strong><span>${unscheduled.map((course) => course.code).join(", ")}</span></div>`);
}

function getAvailableCourses() {
  const fieldCourses = courses.filter((course) => course.field === selectedField);
  return fieldCourses.map((course, index) => ({
    code: course.code,
    name: course.name,
    prereqs: course.prerequis || [],
    contention: index >= fieldCourses.length * 0.66 ? "élevé" : index >= fieldCourses.length * 0.33 ? "moyen" : "faible",
    ...(courseDetails[course.code] || { credits: 3, seats: "libre", schedules: ["Horaire à confirmer"] })
  }));
}

function getCatalogItems() {
  if (catalogType === "courses") return getAvailableCourses();
  return catalogActivities[catalogType].map(([code, name, type, detail]) => ({ code, name, prereqs: [], seats: "libre", schedules: [detail], type }));
}

function getSchedule(course) {
  return selectedSchedules[course.code] || course.schedules[0];
}

function getPlanMetrics(plan = sessionPlans[selectedSession]) {
  const selected = getAvailableCourses().filter((course) => plan.includes(course.code));
  return {
    credits: selected.reduce((total, course) => total + course.credits, 0),
    hours: selected.length * 3
  };
}

function getTargetCredits() {
  return MAX_SESSION_CREDITS;
}

function updatePlanningSettings() {
  const summerOption = sessionSelect.querySelector('option[value="ete-2027"]');
  const sessionCount = Math.max(1, Number(sessionTotalInput.value || 1));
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

function isRegistrationClosed(sessionId = selectedSession) {
  const deadline = registrationDeadlines[sessionId];
  if (!deadline) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const limit = new Date(`${deadline}T23:59:59`);
  return today > limit;
}

function getFutureRegistrationSession() {
  return sessions.find((session) => !isRegistrationClosed(session.id));
}

function renderRegistrationAlert() {
  if (!isRegistrationClosed()) {
    scheduleAlert.hidden = true;
    scheduleAlert.innerHTML = "";
    return;
  }
  const session = sessions.find((item) => item.id === selectedSession);
  const futureSession = getFutureRegistrationSession();
  scheduleAlert.hidden = false;
  scheduleAlert.innerHTML = `<strong>Inscription fermée — ${session.label}</strong>
    <span>La période d’inscription pour cette session est terminée.</span>
    ${futureSession ? `<button type="button" id="go-future-session" data-session="${futureSession.id}">Aller à ${futureSession.label} →</button>` : ""}`;

  const futureButton = scheduleAlert.querySelector("#go-future-session");
  if (futureButton) {
    futureButton.addEventListener("click", () => {
      selectedSession = futureButton.dataset.session;
      sessionSelect.value = selectedSession;
      updatePlanningSettings();
      render();
    });
  }
}

function earlierCourses() {
  const currentIndex = sessions.findIndex((session) => session.id === selectedSession);
  return [...completedCourses, ...sessions.slice(0, currentIndex).flatMap((session) => sessionPlans[session.id])];
}

function plannedAnywhere(code) {
  return completedCourses.includes(code) || Object.values(sessionPlans).some((plan) => plan.includes(code));
}

function renderCompletedCourses() {
  completedCoursesList.innerHTML = getAvailableCourses().map((course) =>
    `<label class="completed-course"><input type="checkbox" data-completed-code="${course.code}" ${completedCourses.includes(course.code) ? "checked" : ""}><span><strong>${course.code}</strong> ${course.name}</span></label>`
  ).join("");
  completedCoursesList.querySelectorAll("[data-completed-code]").forEach((checkbox) => checkbox.addEventListener("change", () => {
    const code = checkbox.dataset.completedCode;
    if (checkbox.checked && !completedCourses.includes(code)) completedCourses.push(code);
    if (!checkbox.checked) {
      const index = completedCourses.indexOf(code);
      if (index >= 0) completedCourses.splice(index, 1);
    }
    render();
  }));
}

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

function renderAlerts() {
  const alerts = [
    { level: "info", text: "Les choix des sessions futures sont des intentions et ne réservent pas de place." },
    { level: "warning", text: "La date limite d'inscription approche dans 5 jours." }
  ];
  const currentPlan = sessionPlans[selectedSession];
  const elevated = getAvailableCourses().filter((course) => currentPlan.includes(course.code) && course.contention === "élevé");
  elevated.forEach((course) => alerts.push({ level: "warning", text: `${course.code} a un contingentement élevé.` }));
  Object.entries(requestStatuses).forEach(([code, status]) => alerts.push({ level: "info", text: `${code} : demande ${status.toLowerCase()}.` }));
  alertsList.innerHTML = alerts.map((alert) => `<span class="alert-item ${alert.level}">${alert.text}</span>`).join("");
}

function renderRequests() {
  const requests = Object.entries(requestStatuses);
  requestCount.textContent = requests.length;
  viewRequestsButton.disabled = requests.length === 0;
  if (!requests.length) {
    requestsPanel.hidden = true;
    viewRequestsButton.setAttribute("aria-expanded", "false");
  }
  requestsList.innerHTML = requests.length ? requests.map(([code, status]) => {
    const course = courses.find((item) => item.code === code);
    return `<div class="request-row"><span><strong>${code}</strong> ${course?.name || "Cours"}</span><small>${status}</small></div>`;
  }).join("") : '<p class="empty-requests">Aucune demande envoyée.</p>';
}

function toggleRequest(code) {
  requestStatuses[code] = requestStatuses[code] ? "" : "en attente";
  if (!requestStatuses[code]) delete requestStatuses[code];
  render();
}

function schedulesOverlap(firstSchedule, secondSchedule) {
  const firstSlot = getScheduleSlot(firstSchedule);
  const secondSlot = getScheduleSlot(secondSchedule);
  return firstSlot && secondSlot && firstSlot.day === secondSlot.day &&
    firstSlot.start < secondSlot.end && secondSlot.start < firstSlot.end;
}

function getCompatibleSchedule(course, plan) {
  const plannedCourses = getAvailableCourses().filter((item) => plan.includes(item.code));
  return course.schedules.find((schedule) =>
    plannedCourses.every((plannedCourse) => !schedulesOverlap(schedule, getSchedule(plannedCourse)))
  ) || null;
}

function placeCoursesAutomatically() {
  if (isRegistrationClosed()) {
    sessionPlans[selectedSession].length = 0;
    return;
  }
  const plan = sessionPlans[selectedSession];
  const completedBefore = earlierCourses();
  const targetCredits = getTargetCredits();
  plan.length = 0;
  const remaining = getAvailableCourses().filter((course) =>
    !plannedAnywhere(course.code) &&
    course.prereqs.every((prereq) => completedBefore.includes(prereq))
  );
  for (const course of remaining) {
    const metrics = getPlanMetrics(plan);
    if (metrics.credits >= targetCredits) break;
    if (metrics.credits + course.credits > MAX_SESSION_CREDITS) continue;
    if (difficulty !== "intense" && metrics.hours + 3 > difficultyLimits[difficulty]) continue;
    const compatibleSchedule = getCompatibleSchedule(course, plan);
    if (!compatibleSchedule) continue;
    selectedSchedules[course.code] = compatibleSchedule;
    plan.push(course.code);
  }
}

function renderCourses() {
  if (coursesLoading) {
    list.innerHTML = '<div class="no-result">Chargement des cours…</div>';
    availableCount.textContent = "0";
    unavailableCount.textContent = "0";
    return;
  }
  if (catalogType !== "courses") {
    const query = search.value.toLowerCase().trim();
    const items = getCatalogItems().filter((item) => `${item.code} ${item.name}`.toLowerCase().includes(query));
    list.innerHTML = items.map((item) => `<article class="course-card"><div class="course-info"><div class="course-code">${item.type}</div><div class="course-name">${item.name}</div><div class="schedule">${item.schedules[0]}</div></div><button class="add-button" disabled title="Planification de cours seulement">i</button></article>`).join("");
    availableCount.textContent = items.length;
    unavailableCount.textContent = 0;
    return;
  }
  const query = search.value.toLowerCase().trim();
  const currentPlan = sessionPlans[selectedSession];
  const completedBefore = earlierCourses();
  const limit = difficultyLimits[difficulty];
  const registrationClosed = isRegistrationClosed();
  const classified = getAvailableCourses().map((course) => {
    const missing = course.prereqs.filter((prereq) => !completedBefore.includes(prereq));
    const locked = missing.length > 0;
    const alreadyAdded = currentPlan.includes(course.code);
    const completedElsewhere = plannedAnywhere(course.code) && !alreadyAdded;
    const currentMetrics = getPlanMetrics(currentPlan);
    const tooMany = difficulty !== "intense" && currentMetrics.hours + 3 > limit && !alreadyAdded;
    const tooManyCredits = currentMetrics.credits + course.credits > MAX_SESSION_CREDITS && !alreadyAdded;
    const scheduleConflict = !alreadyAdded && !getCompatibleSchedule(course, currentPlan);
    const scheduleOptions = course.schedules.map((schedule) => `<option value="${schedule}" ${getSchedule(course) === schedule ? "selected" : ""}>${schedule}</option>`).join("");
    return { course, missing, locked, alreadyAdded, completedElsewhere, tooMany, tooManyCredits, scheduleConflict, registrationClosed, unavailable: registrationClosed || locked || alreadyAdded || completedElsewhere || tooMany || tooManyCredits };
  });
  const matching = classified.filter(({ course }) => `${course.code} ${course.name}`.toLowerCase().includes(query));
  const available = matching.filter((item) => !item.unavailable);
  const unavailable = matching.filter((item) => item.unavailable);
  availableCount.textContent = getAvailableCourses().filter((course) => {
    const item = classified.find((entry) => entry.course.code === course.code);
    return !item.unavailable;
  }).length;
  unavailableCount.textContent = getAvailableCourses().length - Number(availableCount.textContent);
  const visible = courseFilter === "available" ? available : unavailable;
  list.innerHTML = visible.length ? visible.map(({ course, missing, locked, alreadyAdded, completedElsewhere, tooMany, tooManyCredits, scheduleConflict, registrationClosed, unavailable }) => {
    const scheduleOptions = course.schedules.map((schedule) => `<option value="${schedule}" ${getSchedule(course) === schedule ? "selected" : ""}>${schedule}</option>`).join("");
    const request = requestStatuses[course.code];
    const requiresRequest = course.contention === "élevé";
    return `<article class="course-card ${locked ? "locked" : ""}">
      <div class="course-info"><div class="course-code">${course.code}</div><div class="course-name">${course.name}</div>
      ${registrationClosed ? '<div class="lock-note">Inscription fermée — choisissez une session future</div>' : alreadyAdded ? '<div class="prereq">Déjà ajouté à cette session</div>' : completedElsewhere ? '<div class="lock-note">Cours déjà complété dans une autre session</div>' : tooManyCredits ? '<div class="lock-note">Le plafond de 18 crédits est atteint</div>' : tooMany ? '<div class="lock-note">Limite de cette session atteinte</div>' : scheduleConflict ? '<div class="lock-note">Aucun horaire compatible avec cette session</div>' : course.prereqs.length ? `<div class="${locked ? "lock-note" : "prereq"}">${locked ? "Préalable à compléter avant cette session : " + missing.join(", ") : "Préalables complétés : " + course.prereqs.join(", ")}</div>` : "<div class=\"prereq\">Aucun préalable</div>"}<div class="contention ${course.contention}">Contingentement : ${course.contention}</div>${request ? `<div class="request-status">Demande : ${request}</div>` : ""}<label class="schedule-picker">Horaire<select data-schedule-code="${course.code}">${scheduleOptions}</select></label></div>
      ${!requiresRequest ? `<button class="add-button" data-code="${course.code}" ${unavailable ? "disabled" : ""} aria-label="Ajouter ${course.code}">${alreadyAdded ? "✓" : "＋"}</button>` : ""}
      ${requiresRequest && !alreadyAdded ? `<button class="request-button" data-request-code="${course.code}" ${registrationClosed ? "disabled" : ""}>${registrationClosed ? "Inscription fermée" : request ? "Annuler la demande" : "Demander une place"}</button>` : ""}
    </article>`;
  }).join("") : '<div class="no-result">Aucun cours trouvé.</div>';
  list.querySelectorAll(".add-button:not(:disabled)").forEach((button) => button.addEventListener("click", () => {
    const course = getAvailableCourses().find((item) => item.code === button.dataset.code);
    const plan = sessionPlans[selectedSession];
    if (!course || getPlanMetrics(plan).credits + course.credits > MAX_SESSION_CREDITS) return;
    selectedSchedules[course.code] = getSchedule(course);
    plan.push(course.code);
    render();
  }));
  list.querySelectorAll("[data-schedule-code]").forEach((select) => select.addEventListener("change", () => {
    selectedSchedules[select.dataset.scheduleCode] = select.value;
    render();
  }));
  list.querySelectorAll("[data-request-code]").forEach((button) => button.addEventListener("click", () => toggleRequest(button.dataset.requestCode)));
}

function renderPlan() {
  const currentPlan = sessionPlans[selectedSession];
  const selected = getAvailableCourses().filter((course) => currentPlan.includes(course.code));
  count.textContent = `${selected.length} cours`;
  planList.innerHTML = selected.length ? selected.map((course) => `<div class="planned-course"><div><strong>${course.code}</strong><span>${course.name}</span><small>${getSchedule(course)}</small></div><button class="remove-button" data-code="${course.code}" aria-label="Retirer ${course.code}">×</button></div>`).join("") : '<div class="empty-state"><span>＋</span><p>Ajoutez des cours depuis la liste pour construire cette session.</p></div>';
  planList.querySelectorAll(".remove-button").forEach((button) => button.addEventListener("click", () => {
    sessionPlans[selectedSession] = sessionPlans[selectedSession].filter((code) => code !== button.dataset.code);
    render();
  }));
}

function getScheduleSlot(schedule) {
  const match = schedule?.match(/^(\S+) (\d+):(\d+)[–-](\d+):(\d+)$/);
  if (!match) return null;
  return {
    day: match[1],
    start: Number(match[2]) * 60 + Number(match[3]),
    end: Number(match[4]) * 60 + Number(match[5])
  };
}

function findScheduleConflicts() {
  const selected = getAvailableCourses().filter((course) => sessionPlans[selectedSession].includes(course.code));
  const conflicts = [];
  selected.forEach((first, index) => {
    selected.slice(index + 1).forEach((second) => {
      const firstSlot = getScheduleSlot(getSchedule(first));
      const secondSlot = getScheduleSlot(getSchedule(second));
      if (firstSlot && secondSlot && firstSlot.day === secondSlot.day &&
        firstSlot.start < secondSlot.end && secondSlot.start < firstSlot.end) {
        conflicts.push(`${first.code} et ${second.code}`);
      }
    });
  });
  return conflicts;
}

function renderValidation() {
  const currentPlan = sessionPlans[selectedSession];
  const invalid = currentPlan.filter((code) => {
    const course = getAvailableCourses().find((item) => item.code === code);
    return course && course.prereqs.some((prereq) => !earlierCourses().includes(prereq));
  });
  const conflicts = findScheduleConflicts();
  const { credits, hours } = getPlanMetrics(currentPlan);
  document.querySelector("#constraint-summary").textContent = `${credits} / ${MAX_SESSION_CREDITS} crédits · ${hours} h / semaine`;
  document.querySelector("#constraints").classList.toggle("over-limit", credits > MAX_SESSION_CREDITS || hours > 18);
  if (!currentPlan.length) {
    validation.className = "validation neutral";
    validation.innerHTML = '<span class="validation-icon">i</span><div><strong>Vérification des préalables</strong><p>Ajoutez un cours pour commencer.</p></div>';
  } else if (invalid.length) {
    validation.className = "validation invalid";
    validation.innerHTML = `<span class="validation-icon">!</span><div><strong>Préalables à vérifier</strong><p>${invalid.join(", ")} nécessite(nt) un cours complété dans une session précédente.</p></div>`;
  } else if (conflicts.length) {
    validation.className = "validation invalid";
    validation.innerHTML = `<span class="validation-icon">!</span><div><strong>Conflit d’horaire</strong><p>${conflicts.join("; ")} se chevauchent dans cette session.</p></div>`;
  } else if (difficulty !== "intense" && hours > difficultyLimits[difficulty]) {
    validation.className = "validation invalid";
    validation.innerHTML = `<span class="validation-icon">!</span><div><strong>Session trop chargée</strong><p>Cette session dépasse la limite de ${difficultyLimits[difficulty]} heures par semaine.</p></div>`;
  } else {
    validation.className = "validation valid";
    validation.innerHTML = '<span class="validation-icon">✓</span><div><strong>Session conforme</strong><p>Les préalables ont été complétés avant cette session.</p></div>';
  }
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
  renderRegistrationAlert();
  renderTimeTimeline();
  renderRequests();
  renderCalendar();
}

function getExportCourse(code) {
  const course = courses.find((item) => item.code === code);
  if (!course) return { code, name: "Cours inconnu" };
  return {
    code: course.code,
    name: course.name,
    schedule: selectedSchedules[code] || courseDetails[code]?.schedules?.[0] || "Horaire à confirmer",
    credits: courseDetails[code]?.credits || 3
  };
}

function savePlanLocally() {
  try {
    localStorage.setItem(PLAN_STORAGE_KEY, JSON.stringify({
      sessionPlans,
      selectedSchedules,
      completedCourses,
      selectedField,
      selectedProgramId,
      selectedSession,
      difficulty,
      sessionTotal: Number(sessionTotalInput.value || 1),
      includeSummer: includeSummerInput.checked
    }));
  } catch (error) {
    console.warn("Impossible d'enregistrer le plan dans ce navigateur.", error);
  }
}

function restorePlan() {
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(PLAN_STORAGE_KEY));
  } catch (error) {
    console.warn("Impossible de lire le plan enregistré.", error);
    return;
  }
  if (!saved) return;

  const readCourseCodes = (codes) => Array.isArray(codes)
    ? codes.filter((code) => typeof code === "string" && /^[a-z0-9 -]+$/i.test(code))
    : [];
  sessions.forEach(({ id }) => {
    sessionPlans[id] = readCourseCodes(saved.sessionPlans?.[id]);
  });
  completedCourses.push(...readCourseCodes(saved.completedCourses));
  Object.values(sessionPlans).flat().forEach((code) => {
    const schedule = saved.selectedSchedules?.[code];
    const options = courseDetails[code]?.schedules || ["Horaire à confirmer"];
    if (options.includes(schedule)) selectedSchedules[code] = schedule;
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
    completedCourses: completedCourses.map(getExportCourse),
    sessions: sessions.map((session) => ({
      id: session.id,
      name: session.label,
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

document.querySelectorAll(".field-option").forEach((button) => button.addEventListener("click", () => {
  selectedField = button.dataset.field;
  selectedProgramId = PROGRAMS[selectedField][0].id;
  document.querySelectorAll(".field-option").forEach((option) => option.classList.toggle("selected", option === button));
  search.value = "";
  renderProgramOptions();
  loadCoursesFromApi();
  render();
}));
programSelect.addEventListener("change", () => {
  selectedProgramId = programSelect.value;
  loadCoursesFromApi();
});
document.querySelector("#to-completed").addEventListener("click", () => showWorkflowStep(completedStep));
document.querySelector("#back-to-domain").addEventListener("click", () => showWorkflowStep(domainStep));
document.querySelector("#to-planner").addEventListener("click", () => showWorkflowStep(plannerStep));
document.querySelector("#view-calendar").addEventListener("click", () => {
  renderCalendar();
  showWorkflowStep(calendarStep);
});
document.querySelector("#back-to-planner").addEventListener("click", () => showWorkflowStep(plannerStep));
viewRequestsButton.addEventListener("click", () => {
  requestsPanel.hidden = !requestsPanel.hidden;
  viewRequestsButton.setAttribute("aria-expanded", String(!requestsPanel.hidden));
});
sessionSelect.addEventListener("change", () => {
  selectedSession = sessionSelect.value;
  updatePlanningSettings();
  render();
});
document.querySelectorAll(".difficulty-option").forEach((button) => button.addEventListener("click", () => {
  difficulty = button.dataset.difficulty;
  document.querySelectorAll(".difficulty-option").forEach((option) => option.classList.toggle("selected", option === button));
  placeCoursesAutomatically();
  render();
}));
function refreshFromPlanningSettings() {
  updatePlanningSettings();
  placeCoursesAutomatically();
  render();
}
sessionTotalInput.addEventListener("input", refreshFromPlanningSettings);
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
document.querySelector("#save-plan").addEventListener("click", (event) => {
  savePlanLocally();
  downloadPlan();
  event.currentTarget.innerHTML = "Fichier téléchargé <span>✓</span>";
});
document.querySelector("#reset-plan").addEventListener("click", () => {
  try {
    localStorage.removeItem(PLAN_STORAGE_KEY);
  } catch (error) {
    console.warn("Impossible de supprimer le plan enregistré.", error);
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
  courseFilter = "available";
  catalogType = "courses";
  sessionTotalInput.value = "3";
  includeSummerInput.checked = false;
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
  document.querySelector("#save-plan").innerHTML = "Enregistrer mon plan <span>→</span>";
  render();
});
restorePlan();
render();
showWorkflowStep(domainStep);
loadPrograms()
  .then(() => loadCoursesFromApi())
  .catch((error) => {
    console.error("Impossible de charger les programmes Planifium.", error);
    setApiStatus("Impossible de charger les programmes Planifium.", "error");
  });
