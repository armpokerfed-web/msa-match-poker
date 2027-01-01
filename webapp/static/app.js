const translations = {
  ru: {home: "Главная", tournaments: "Турниры", rating: "Рейтинг", profile: "Профиль", lessons: "Обучение", admin: "Админ", intro: "Только рейтинг — без денежных ставок и призов.", task: "Задание", answer: "Ответ", place: "Место", points: "Очки", role: "Роль", error: "Откройте приложение через Telegram или попробуйте позже.", players: "Игроки", academy: "Обучение MSA", preview: "Демо-режим: показаны примерные данные.", demo: "Демо", tournamentName: "Учебный турнир MSA", tournamentInfo: "Командный Match Poker · 3 стола · 27 участников", tournamentStatus: "Только рейтинговые очки", player: "Игрок", guest: "Гость", demoRating: "Демо-рейтинг", placePoints: "Очки за место"},
  hy: {home: "Գլխավոր", tournaments: "Մրցաշարեր", rating: "Վարկանիշ", profile: "Պրոֆիլ", lessons: "Ուսուցում", admin: "Ադմին", intro: "Միայն վարկանիշ՝ առանց դրամական խաղադրույքների և մրցանակների։", task: "Առաջադրանք", answer: "Պատասխան", place: "Տեղ", points: "Միավոր", role: "Դեր", error: "Բացեք հավելվածը Telegram-ից կամ փորձեք ավելի ուշ։", players: "Խաղացողներ", academy: "MSA ուսուցում", preview: "Ցուցադրական ռեժիմ՝ օրինակելի տվյալներ։", demo: "Դեմո", tournamentName: "MSA ուսումնական մրցաշար", tournamentInfo: "Թիմային Match Poker · 3 սեղան · 27 մասնակից", tournamentStatus: "Միայն վարկանիշային միավորներ", player: "Խաղացող", guest: "Հյուր", demoRating: "Ցուցադրական վարկանիշ", placePoints: "Միավորներն ըստ տեղերի"},
  en: {home: "Home", tournaments: "Tournaments", rating: "Rating", profile: "Profile", lessons: "Learning", admin: "Admin", intro: "Rating only — no money bets or prizes.", task: "Task", answer: "Answer", place: "Place", points: "Points", role: "Role", error: "Open the app in Telegram or try again later.", players: "Players", academy: "MSA Learning", preview: "Preview mode: showing demo data.", demo: "Demo", tournamentName: "MSA Training Tournament", tournamentInfo: "Team Match Poker · 3 tables · 27 players", tournamentStatus: "Rating points only", player: "Player", guest: "Guest", demoRating: "Demo rating", placePoints: "Points by place"}
};
// Shown when lesson files cannot be fetched (e.g. opened from disk).
const lessonTitles = [
  "Ի՞նչ է Match Poker-ը",
  "Անձնական և ընդհանուր քարտեր",
  "Քարտերի բացման հերթականությունը",
  "Զույգ և երկու զույգ",
  "Եռյակ, ստրեյթ և ֆլեշ",
  "Ֆուլ հաուս և ավելի ուժեղ ձեռքեր",
  "Լավագույն հնգյակը և հավասարությունը",
  "Որոշում՝ հայտնի տեղեկությամբ",
  "Թիմային արդյունք և վարկանիշ",
  "Արդար խաղ և առաջընթաց",
];
const telegram = window.Telegram?.WebApp;
const language = document.querySelector("#language");
const content = document.querySelector("#content");
const navigation = document.querySelector("#navigation");
let current = new URLSearchParams(location.search).get("screen") || "home";
let user;
let preview = false;
let generation = 0;
const preferred = telegram?.initDataUnsafe?.user?.language_code?.slice(0, 2);
language.value = translations[preferred] ? preferred : "ru";
telegram?.ready();

async function api(path) {
  const response = await fetch(`/api/${path}`, {headers: {"X-Telegram-Init-Data": telegram?.initData || ""}});
  if (!response.ok) throw Object.assign(new Error("Request failed"), {status: response.status});
  return response.json();
}

function element(tag, text, parent = content) {
  const node = document.createElement(tag);
  node.textContent = text;
  parent.appendChild(node);
  return node;
}

// Without Telegram launch data or an API (static hosting), fall back to demo data.
async function loadUser() {
  if (telegram?.initData) {
    try {
      return await api("me");
    } catch (error) {
      if (error.status !== 404) throw error;
    }
  }
  preview = true;
  return {name: "", role: "player"};
}

async function demoLessons() {
  try {
    return await Promise.all(lessonTitles.map(async (title, index) => {
      const response = await fetch(`../content/msa/${String(index + 1).padStart(2, "0")}.json`);
      if (!response.ok) throw new Error("Request failed");
      return response.json();
    }));
  } catch {
    return lessonTitles.map(title => ({title}));
  }
}

// Mirrors db/seed/points.sql.
function demoPoints() {
  return Array.from({length: 27}, (_, index) => {
    const place = index + 1;
    const points = [100, 70, 50, 40][index] ?? (place <= 8 ? 30 : place <= 16 ? 20 : 10);
    return {place, points};
  });
}

function table(headings, rows) {
  const node = element("table", "");
  const header = element("tr", "", node);
  for (const heading of headings) element("th", heading, header);
  for (const cells of rows) {
    const row = element("tr", "", node);
    for (const cell of cells) element("td", cell, row);
  }
}

function navButton(screen, parent, t) {
  const button = element("button", t[screen], parent);
  button.type = "button";
  button.setAttribute("aria-current", screen === current ? "page" : "false");
  button.addEventListener("click", () => { current = screen; window.scrollTo(0, 0); render(); });
}

async function render() {
  const renderGeneration = ++generation;
  const t = translations[language.value];
  document.documentElement.lang = language.value;
  navigation.replaceChildren();
  content.replaceChildren();
  try {
    user ||= await loadUser();
    if (renderGeneration !== generation) return;
    const banner = document.querySelector("#preview");
    banner.textContent = t.preview;
    banner.hidden = !preview;
    const screens = ["home", "lessons", "tournaments", "rating", "profile"];
    if (["moderator", "admin", "superadmin"].includes(user.role)) screens.push("admin");
    if (!screens.includes(current)) current = "home";
    for (const screen of screens) navButton(screen, navigation, t);
    element("h2", current === "lessons" ? t.academy : t[current]);
    if (current === "home") {
      element("p", t.intro);
      const tiles = element("div", "");
      tiles.className = "tiles";
      for (const screen of ["lessons", "tournaments", "rating", "profile"]) navButton(screen, tiles, t);
    }
    if (current === "tournaments") {
      const article = element("article", "");
      element("span", t.demo, article).className = "badge";
      element("h3", t.tournamentName, article);
      element("p", t.tournamentInfo, article);
      element("p", t.tournamentStatus, article);
    }
    if (current === "profile") {
      const article = element("article", "");
      element("h3", preview ? t.guest : user.name, article);
      element("p", `${t.role}: ${user.role}`, article);
    }
    if (current === "lessons") {
      const lessons = preview ? await demoLessons() : await api("lessons");
      if (renderGeneration !== generation) return;
      lessons.forEach((lesson, index) => {
        const article = element("article", "");
        article.lang = "hy";
        const body = element("details", "", article);
        element("summary", `${index + 1}. ${lesson.title}`, body);
        if (!lesson.text) return;
        element("p", lesson.text, body);
        element("p", `${t.task}: ${lesson.task}`, body);
        const details = element("details", "", body);
        element("summary", t.answer, details);
        element("p", lesson.answer, details);
      });
    }
    if (current === "rating") {
      const points = preview ? demoPoints() : await api("points");
      if (renderGeneration !== generation) return;
      element("h3", t.demoRating);
      table([t.place, t.player, t.points],
        demoPoints().slice(0, 8).map((item, index) => [item.place, `${t.player} ${"ABCDEFGH"[index]}`, item.points]));
      element("h3", t.placePoints);
      table([t.place, t.points], points.map(item => [item.place, item.points]));
    }
    if (current === "admin") {
      const data = await api("admin");
      if (renderGeneration !== generation) return;
      renderAdmin(data, t, content);
    }
  } catch {
    if (renderGeneration !== generation) return;
    content.replaceChildren();
    element("p", t.error);
  }
}
language.addEventListener("change", render);
render();
