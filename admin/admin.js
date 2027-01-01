function renderAdmin(data, translations, container) {
  const summary = document.createElement("p");
  summary.textContent = `${translations.players}: ${data.players}`;
  container.appendChild(summary);
}
