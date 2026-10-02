const courses = [
    { "field": "informatique", "code": "IFT1005", "name": "Design et développement Web", "prerequis": []},
    { "field": "informatique", "code": "IFT1015", "name": "Programmation 1", "prerequis": [] },
    { "field": "informatique", "code": "IFT1025", "name": "Programmation 2", "prerequis": ["IFT1015"] },
    { "field": "informatique", "code": "IFT2255", "name": "Génie logiciel", "prerequis": ["IFT1025"] },
    { "field": "informatique", "code": "IFT1065", "name": "Structures discrètes en informatique", "prerequis": [] },
    { "field": "informatique", "code": "IFT1215", "name": "Introduction aux systèmes informatiques", "prerequis": [] },
    { "field": "informatique", "code": "IFT1227", "name": "Architecture des ordinateurs 1", "prerequis": ["IFT1065", "IFT1215"] },
    { "field": "informatique", "code": "IFT1575", "name": "Modèles de recherche opérationnelle", "prerequis": [] },
    { "field": "informatique", "code": "IFT2015", "name": "Structures de données", "prerequis": ["IFT1025", "IFT1065"] },
    { "field": "informatique", "code": "IFT2035", "name": "Concepts des langages de programmation", "prerequis": ["IFT1025"] },
    { "field": "informatique", "code": "IFT2105", "name": "Introduction à l'informatique théorique", "prerequis": ["IFT1015","IFT1065"] },
    { "field": "informatique", "code": "IFT2125", "name": "Introduction à l'algorithmique", "prerequis": ["IFT2015"] },
    { "field": "informatique", "code": "IFT2245", "name": "Systèmes d'exploitation", "prerequis": ["IFT1227", "IFT2035"] },
    { "field": "informatique", "code": "IFT2505", "name": "Optimisation linéaire", "prerequis": [] },
    { "field": "informatique", "code": "IFT3065", "name": "Langages de programmation et compilation", "prerequis": ["IFT2035"] },
    { "field": "informatique", "code": "IFT3275", "name": "Sécurité informatique", "prerequis": [] },
    { "field": "informatique", "code": "IFT3295", "name": "Bio-informatique", "prerequis": ["IFT2015"] },
    { "field": "informatique", "code": "IFT3325", "name": "Téléinformatique", "prerequis": ["IFT2245"] },
    { "field": "informatique", "code": "IFT3395", "name": "Fondements de l'apprentissage machine", "prerequis": ["IFT2125"] },
    { "field": "informatique", "code": "IFT3700", "name": "Introduction à la science des données", "prerequis": ["IFT2015"] },
    { "field": "informatique", "code": "IFT3913", "name": "Qualité du logiciel et métriques", "prerequis": ["IFT2255"] },

    { "field": "mathematiques", "code": "MAT1400", "name": "Calcul 1", "prerequis": [] },
    { "field": "mathematiques", "code": "MAT1500", "name": "Mathématiques discrètes", "prerequis": [] },
    { "field": "mathematiques", "code": "MAT1600", "name": "Algèbre linéaire", "prerequis": [] },
    { "field": "mathematiques", "code": "STT1700", "name": "Introduction à la statistique", "prerequis": [] },
    { "field": "mathematiques", "code": "MAT1000", "name": "Analyse 1", "prerequis": [] },
    { "field": "mathematiques", "code": "MAT1720", "name": "Probabilités", "prerequis": [] },
    { "field": "mathematiques", "code": "MAT1681", "name": "Math. assistées par ordinateur", "prerequis": ["MAT1400", "MAT1600"] },
    { "field": "mathematiques", "code": "MAT2115", "name": "Équations différentielles", "prerequis": ["MAT1400", "MAT1600"] },
    { "field": "mathematiques", "code": "MAT2050", "name": "Analyse 2", "prerequis": ["MAT1000"] },
    { "field": "mathematiques", "code": "MAT2600", "name": "Algèbre 1", "prerequis": ["MAT1600"] },
    { "field": "mathematiques", "code": "MAT2717", "name": "Processus stochastiques", "prerequis": ["MAT1600", "MAT1720"] },
    { "field": "mathematiques", "code": "MAT3632", "name": "Théorie des nombres", "prerequis": ["MAT1500","MAT2600"] },
    { "field": "mathematiques", "code": "MAT2100", "name": "Analyse 3", "prerequis": ["MAT1000"] },
    { "field": "mathematiques", "code": "MAT2130", "name": "Variable complexe", "prerequis": ["MAT1000"] },
    { "field": "mathematiques", "code": "MAT2611", "name": "Algèbre 2", "prerequis": ["MAT2600"] },
    { "field": "mathematiques", "code": "MAT2719", "name": "Marches et graphes aléatoires", "prerequis": ["MAT1000","MAT1720"] },
    { "field": "mathematiques", "code": "MAT2300", "name": "Géométrie différentielle", "prerequis": ["MAT1000", "MAT1600", "MAT1400"] },
    { "field": "mathematiques", "code": "MAT2412", "name": "Analyse numérique", "prerequis": ["MAT1600", "MAT1400"] },


    { "field": "chimie", "code": "CHM1301", "name": "Structure et réactivité moléculaire 1", "prerequis": [] },
    { "field": "chimie", "code": "CHM1401", "name": "Chimie physique 1: thermodynamique chimique", "prerequis": [] },
    { "field": "chimie", "code": "CHM1501", "name": "Chimie expérimentale 1", "prerequis": [] },
    { "field": "chimie", "code": "CHM1503", "name": "Analyses moléculaires par spectroscopie", "prerequis": [] },
    { "field": "chimie", "code": "CHM1510", "name": "Communication scientifique et carrières en chimie", "prerequis": [] },
    { "field": "chimie", "code": "CHM1511", "name": "Numératie en chimie", "prerequis": [] },
    { "field": "chimie", "code": "CHM1201", "name": "Structure atomique et moléculaire inorganique", "prerequis": [] },
    { "field": "chimie", "code": "CHM1302", "name": "Structure et réactivité moléculaire 2", "prerequis": ["CHM1301"] },
    { "field": "chimie", "code": "CHM1402", "name": "Chimie physique 2: équilibres et cinétique", "prerequis": ["CHM1401"] },
    { "field": "chimie", "code": "CHM1502", "name": "Chimie expérimentale 2", "prerequis": ["CHM1501"] },
    { "field": "chimie", "code": "CHM1602", "name": "Chimie de l’environnement : eaux et sols", "prerequis": [] },
    { "field": "chimie", "code": "CHM2103", "name": "Électrochimie et énergie", "prerequis": ["CHM1401"] },
    { "field": "chimie", "code": "CHM2201", "name": "Structure et propriétés des composés inorganiques", "prerequis": ["CHM1201"] },
    { "field": "chimie", "code": "CHM2320", "name": "Laboratoire de principes de synthèse", "prerequis": ["CHM1201", "CHM1302", "CHM1502"] },
    { "field": "chimie", "code": "CHM2411", "name": "Chimie physique 3 : quantique et spectroscopie", "prerequis": ["CHM1511"] },
    { "field": "chimie", "code": "CHM2501", "name": "Chimie biologique et santé", "prerequis": ["CHM1302", "CHM1503", "CHM1402"] }

  ];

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
let selectedSession = "automne-2026";
let difficulty = "balanced";
let courseFilter = "available";
let catalogType = "courses";
const sessionPlans = { "automne-2026": [], "hiver-2027": [], "ete-2027": [], "automne-2027": [], "hiver-2028": [] };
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

function showScheduleAlert(code, previousSchedule, nextSchedule) {
  scheduleAlert.textContent = `${code} : horaire changé de « ${previousSchedule} » à « ${nextSchedule} ».`;
  scheduleAlert.hidden = false;
  window.clearTimeout(showScheduleAlert.timer);
  showScheduleAlert.timer = window.setTimeout(() => {
    scheduleAlert.hidden = true;
  }, 5000);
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
  summerOption.disabled = !includeSummerInput.checked;
  const sessionCount = Math.max(1, Number(sessionTotalInput.value || 1));
  sessionSelect.querySelectorAll("option").forEach((option, index) => {
    option.disabled = index >= sessionCount || (option.value === "ete-2027" && !includeSummerInput.checked);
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
    return { course, missing, locked, alreadyAdded, completedElsewhere, tooMany, tooManyCredits, scheduleConflict, unavailable: locked || alreadyAdded || completedElsewhere || tooMany || tooManyCredits || scheduleConflict };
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
  list.innerHTML = visible.length ? visible.map(({ course, missing, locked, alreadyAdded, completedElsewhere, tooMany, tooManyCredits, scheduleConflict, unavailable }) => {
    const scheduleOptions = course.schedules.map((schedule) => `<option value="${schedule}" ${getSchedule(course) === schedule ? "selected" : ""}>${schedule}</option>`).join("");
    const request = requestStatuses[course.code];
    const requiresRequest = course.contention === "élevé";
    return `<article class="course-card ${locked ? "locked" : ""}">
      <div class="course-info"><div class="course-code">${course.code}</div><div class="course-name">${course.name}</div>
      ${alreadyAdded ? '<div class="prereq">Déjà ajouté à cette session</div>' : completedElsewhere ? '<div class="lock-note">Cours déjà complété dans une autre session</div>' : tooManyCredits ? '<div class="lock-note">Le plafond de 18 crédits est atteint</div>' : tooMany ? '<div class="lock-note">Limite de cette session atteinte</div>' : scheduleConflict ? '<div class="lock-note">Aucun horaire compatible avec cette session</div>' : course.prereqs.length ? `<div class="${locked ? "lock-note" : "prereq"}">${locked ? "Préalable à compléter avant cette session : " + missing.join(", ") : "Préalables complétés : " + course.prereqs.join(", ")}</div>` : "<div class=\"prereq\">Aucun préalable</div>"}<div class="contention ${course.contention}">Contingentement : ${course.contention}</div>${request ? `<div class="request-status">Demande : ${request}</div>` : ""}<label class="schedule-picker">Horaire<select data-schedule-code="${course.code}">${scheduleOptions}</select></label></div>
      ${!requiresRequest ? `<button class="add-button" data-code="${course.code}" ${unavailable ? "disabled" : ""} aria-label="Ajouter ${course.code}">${alreadyAdded ? "✓" : "＋"}</button>` : ""}
      ${requiresRequest && !alreadyAdded ? `<button class="request-button" data-request-code="${course.code}">${request ? "Annuler la demande" : "Demander une place"}</button>` : ""}
    </article>`;
  }).join("") : '<div class="no-result">Aucun cours trouvé.</div>';
  list.querySelectorAll(".add-button:not(:disabled)").forEach((button) => button.addEventListener("click", () => {
    const course = getAvailableCourses().find((item) => item.code === button.dataset.code);
    const plan = sessionPlans[selectedSession];
    if (!course || getPlanMetrics(plan).credits + course.credits > MAX_SESSION_CREDITS) return;
    const compatibleSchedule = getCompatibleSchedule(course, plan);
    if (!compatibleSchedule) return;
    selectedSchedules[course.code] = compatibleSchedule;
    plan.push(course.code);
    render();
  }));
  list.querySelectorAll("[data-schedule-code]").forEach((select) => select.addEventListener("change", () => {
    const previousSchedule = selectedSchedules[select.dataset.scheduleCode] || select.options[0].value;
    selectedSchedules[select.dataset.scheduleCode] = select.value;
    if (previousSchedule !== select.value) showScheduleAlert(select.dataset.scheduleCode, previousSchedule, select.value);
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
  const match = schedule.match(/^(\S+) (\d+):(\d+)[–-](\d+):(\d+)$/);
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
  document.querySelectorAll(".field-option").forEach((option) => option.classList.toggle("selected", option === button));
  search.value = "";
  render();
}));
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
  downloadPlan();
  event.currentTarget.innerHTML = "Fichier téléchargé <span>✓</span>";
});
document.querySelector("#reset-plan").addEventListener("click", () => {
  Object.keys(sessionPlans).forEach((sessionId) => {
    sessionPlans[sessionId].length = 0;
  });
  Object.keys(selectedSchedules).forEach((code) => delete selectedSchedules[code]);
  completedCourses.length = 0;
  Object.keys(requestStatuses).forEach((code) => delete requestStatuses[code]);
  selectedSession = "automne-2026";
  selectedField = "informatique";
  difficulty = "balanced";
  courseFilter = "available";
  catalogType = "courses";
  sessionTotalInput.value = "3";
  includeSummerInput.checked = false;
  sessionSelect.value = selectedSession;
  search.value = "";
  document.querySelectorAll(".field-option").forEach((option) => option.classList.toggle("selected", option.dataset.field === selectedField));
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
render();
showWorkflowStep(domainStep);
