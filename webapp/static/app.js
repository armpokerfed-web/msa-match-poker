const translations = {
  ru: {home: "Главная", tournaments: "Турниры", rating: "Рейтинг", profile: "Профиль", lessons: "Обучение", admin: "Админ", intro: "Только рейтинг — без денежных ставок и призов.", empty: "Раздел в разработке.", task: "Задание", answer: "Ответ", place: "Место", points: "Очки", role: "Роль", error: "Откройте приложение через Telegram или попробуйте позже.", players: "Игроки"},
  hy: {home: "Գլխավոր", tournaments: "Մրցաշարեր", rating: "Վարկանիշ", profile: "Պրոֆիլ", lessons: "Ուսուցում", admin: "Ադմին", intro: "Միայն վարկանիշ՝ առանց դրամական խաղադրույքների և մրցանակների։", empty: "Բաժինը մշակման փուլում է։", task: "Առաջադրանք", answer: "Պատասխան", place: "Տեղ", points: "Միավոր", role: "Դեր", error: "Բացեք հավելվածը Telegram-ից կամ փորձեք ավելի ուշ։", players: "Խաղացողներ"},
  en: {home: "Home", tournaments: "Tournaments", rating: "Rating", profile: "Profile", lessons: "Learning", admin: "Admin", intro: "Rating only — no money bets or prizes.", empty: "Coming soon.", task: "Task", answer: "Answer", place: "Place", points: "Points", role: "Role", error: "Open the app in Telegram or try again later.", players: "Players"}
};
const telegram = window.Telegram?.WebApp;
const language = document.querySelector("#language");
const content = document.querySelector("#content");
const navigation = document.querySelector("#navigation");
let current = new URLSearchParams(location.search).get("screen") || "home";
let user;
let generation = 0;
const preferred = telegram?.initDataUnsafe?.user?.language_code?.slice(0, 2);
language.value = translations[preferred] ? preferred : "ru";
telegram?.ready();

async function api(path) {
  const response = await fetch(`/api/${path}`, {headers: {"X-Telegram-Init-Data": telegram?.initData || ""}});
  if (!response.ok) throw new Error("Request failed");
  return response.json();
}

function element(tag, text, parent = content) {
  const node = document.createElement(tag);
  node.textContent = text;
  parent.appendChild(node);
  return node;
}

async function render() {
  const renderGeneration = ++generation;
  const t = translations[language.value];
  document.documentElement.lang = language.value;
  navigation.replaceChildren();
  content.replaceChildren();
  try {
    user ||= await api("me");
    if (renderGeneration !== generation) return;
    const screens = ["home", "tournaments", "rating", "profile", "lessons"];
    if (["moderator", "admin", "superadmin"].includes(user.role)) screens.push("admin");
    if (!screens.includes(current)) current = "home";
    for (const screen of screens) {
      const button = element("button", t[screen], navigation);
      button.type = "button";
      button.setAttribute("aria-current", screen === current ? "page" : "false");
      button.addEventListener("click", () => { current = screen; render(); });
    }
    element("h2", t[current]);
    if (current === "home") element("p", t.intro);
    if (current === "tournaments") element("p", t.empty);
    if (current === "profile") {
      element("p", user.name);
      element("p", `${t.role}: ${user.role}`);
    }
    if (current === "lessons") {
      const lessons = await api("lessons");
      if (renderGeneration !== generation) return;
      for (const lesson of lessons) {
        const article = element("article", "");
        element("h3", lesson.title, article);
        element("p", lesson.text, article);
        element("p", `${t.task}: ${lesson.task}`, article);
        const details = element("details", "", article);
        element("summary", t.answer, details);
        element("p", lesson.answer, details);
      }
    }
    if (current === "rating") {
      const points = await api("points");
      if (renderGeneration !== generation) return;
      element("p", t.empty);
      const table = element("table", "");
      const header = element("tr", "", table);
      element("th", t.place, header);
      element("th", t.points, header);
      for (const item of points) {
        const row = element("tr", "", table);
        element("td", item.place, row);
        element("td", item.points, row);
      }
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
