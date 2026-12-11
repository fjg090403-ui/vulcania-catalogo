import { config } from "./config.js";
import { fold, getCatalog } from "./catalog.js";

const $ = id => document.getElementById(id);
const home = $("home");
const detail = $("detail");
const grid = $("games");
const search = $("search");
const clearSearch = $("clear-search");
const dialog = $("filter-dialog");
const galleryLightbox = $("gallery-lightbox");
const galleryLightboxImage = $("gallery-lightbox-image");
const form = $("filter-form");
const trigger = $("open-filters");
const chips = $("active-filters");
const num = new Intl.NumberFormat("es");
const collator = new Intl.Collator("es", { sensitivity: "base" });
const icons = {
  people: '<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m16 0v-2a4 4 0 0 0-3-3.87"/><circle cx="10" cy="7" r="4"/><path d="M17 3.13a4 4 0 0 1 0 7.75"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  age: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8m-4-4h8"/>',
  levels: '<path d="M5 19v-4m7 4v-8m7 8V5"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  dice: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M7.5 7.5h.01M16.5 7.5h.01M12 12h.01m-4.51 4.5h.01m8.99 0h.01"/>',
  play: '<path d="m8 5 12 7-12 7z" fill="currentColor" stroke="none"/>',
  pause: '<path d="M9 5v14m6-14v14" stroke-width="3"/>',
  expand: '<path d="M9 4H4v5m11-5h5v5m0 6v5h-5M4 15v5h5"/>',
  collapse: '<path d="M4 9h5V4m11 5h-5V4m0 16v-5h5M9 20v-5H4"/>'
};

function icon(name) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
}

function node(tag, className, content) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (content !== undefined) element.textContent = content;
  return element;
}

function action(text, className, callback) {
  const button = node("button", className, text);
  button.type = "button";
  button.addEventListener("click", callback);
  return button;
}

const gameRoute = id => `#juego/${encodeURIComponent(id)}`;
const playerCount = game => game.min === null ? "" : game.min === game.max ? String(game.min) : `${game.min}–${game.max}`;
const duration = game => {
  if (game.minutes === null) return "";
  return game.maxMinutes > game.minutes ? `${game.minutes}–${game.maxMinutes} min` : `${game.minutes} min`;
};
let games = [];
let filters = [];
let active = {};
let ready = false;
let current = null;
let returnPosition = null;
let releaseVideoPlayback = () => {};

function showSkeletons() {
  for (let index = 0; index < 6; index++) {
    const card = node("div", "card loading-card");
    card.setAttribute("aria-hidden", "true");
    card.innerHTML = '<div class="media pending"></div><div class="card-copy"><div class="loading-line"></div><div class="loading-line"></div></div>';
    grid.append(card);
  }
}

/* El contorno se asocia a la foto exacta de Drive, no al juego.
   Si se cambia su enlace en el Excel, la foto nueva usa su propia transparencia. */
const coverMasks = {
  "1IHFDs1_x5SZcIRflNXj3uG6tv8mtnh8l": ["polygon(15.72% 6.93%, 75% 2.15%, 83.98% 5.37%, 83.98% 93.46%, 75.39% 98.14%, 15.72% 94.82%)", "scale(0.98)"], // unlock
  "1XFC0go-Md2IgcklfhePnmhBSEVrHjzWn": ["polygon(16.74% 6.98%, 76.74% 2.33%, 81.86% 5.12%, 82.33% 93.95%, 73.95% 96.74%, 16.74% 94.42%)", "scale(0.996) translate(0.47%, 0.47%)"], // all-in
  "1ryyBJGQbCcJRwcFHUUYNoL_tQ1j62tGI": ["polygon(0.83% 3.53%, 14.44% 0.47%, 98.33% 7.06%, 99.44% 9.41%, 99.17% 91.53%, 97.22% 93.18%, 15.28% 97.18%, 1.11% 93.88%)", "scale(0.953) translate(-0.14%, 1.18%)"], // 7-wonders-duel
  "1ijPKDZy8jjvTIN1983pnr3EevlxOAlcG": ["polygon(17.67% 5.12%, 75.35% 0.47%, 81.86% 3.72%, 82.33% 95.81%, 75.35% 99.07%, 17.67% 94.42%)", "scale(0.953) translate(0.00%, 0.23%)"], // tag-team
  "12UU2rBGDGnQ5Vh_uB__5dR7ORfPtAsQ3": ["polygon(1.86% 11.16%, 87.91% 2.33%, 97.67% 6.05%, 98.14% 94.88%, 88.37% 98.14%, 1.86% 90.23%)", "scale(0.976) translate(0.00%, -0.23%)"], // toy-battle
  "1p5i3M2FWdkIUaLG1tO0gwGm8IdGTa1tb": ["polygon(17.67% 6.98%, 70.70% 1.86%, 81.86% 5.12%, 81.86% 93.95%, 70.70% 97.67%, 17.67% 92.09%)", "scale(0.981) translate(0.23%, 0.23%)"], // splendor-duel
  "15clZRO6BNWAdDGmDZn8qGpeIq1ixo2Fu": ["polygon(8.37% 10.23%, 82.33% 1.40%, 91.16% 4.19%, 91.16% 93.95%, 82.33% 98.14%, 8.37% 89.30%)", "scale(0.972) translate(0.23%, 0.23%)"], // garabatos-fatidicos
  "1IuwIdK67wckmdNEJ7QCIm2ASxp3zS-3t": ["polygon(2.33% 13.95%, 22.79% 3.72%, 95.81% 16.74%, 90.70% 81.86%, 76.28% 96.74%, 0.93% 77.67%)", "scale(0.991) translate(1.63%, -0.23%)"], // times-up
  "1TH7kMgdcMHv7VF9-HQUhW3XODz-pXoYU": ["polygon(7.91% 11.63%, 18.60% 8.37%, 92.09% 13.02%, 88.37% 86.98%, 83.72% 97.21%, 10.70% 86.05%)", "scale(1.058) translate(0.00%, -2.79%)"], // harmonies
  "1HIbbxnkoavlkB3onmZzsOsujCfzZ2KRv": ["polygon(7.78% 9.72%, 85.00% 4.44%, 92.50% 7.22%, 92.50% 91.11%, 85.00% 95.00%, 7.78% 89.44%)", "scale(1.038) translate(-0.14%, 0.28%)"], // azul
  "1lkaNftVkP9P9dA2XiqaP2dxF4pCW7y7O": ["polygon(14.88% 6.05%, 76.28% 0.47%, 85.12% 4.65%, 84.65% 94.42%, 76.28% 99.07%, 14.88% 93.95%)", "scale(0.953) translate(0.00%, 0.23%)"], // jinxo
  "1THBxa3yTiZ2qJFtX2qagHESskGIY3Fqg": ["polygon(5.12% 6.05%, 85.12% 0.47%, 94.42% 1.40%, 94.42% 96.74%, 88.37% 99.53%, 5.12% 93.95%)", "scale(0.949) translate(0.23%, 0.00%)"], // whirly-derby
  "1loGAhPBFx2KDu4QV4b6fKRomlQNgKeSH": ["polygon(14.42% 6.05%, 78.60% 0.93%, 85.12% 3.72%, 85.12% 95.35%, 79.07% 99.07%, 14.42% 93.95%)", "scale(0.958) translate(0.23%, 0.00%)"], // coffee-rush
  "1rcA48rx6Ybslz7hSO7XmmPy6rFxUuZVH": ["polygon(5.58% 8.37%, 85.12% 1.40%, 92.56% 4.19%, 93.02% 95.35%, 85.58% 99.07%, 5.58% 92.09%)", "scale(0.962) translate(0.70%, -0.23%)"], // potion-explosion
  "1OkfyG_x3--PfruVetsWuR3ELe_GNfkxY": ["polygon(8.37% 5.58%, 19.53% 2.33%, 91.63% 10.23%, 89.77% 88.84%, 82.79% 96.74%, 11.16% 82.33%)", "scale(0.996) translate(0.00%, 0.47%)"], // dixit
  "1IeYdmHQdjEiKgh-29uQhNKPa8zIyxtxA": ["polygon(14.42% 5.58%, 74.88% 1.86%, 86.05% 5.12%, 85.58% 89.77%, 24.65% 97.21%, 14.88% 90.23%)", "scale(0.986) translate(-0.23%, 0.47%)"], // burst
  "11pKTAVJMhvmFihS6pW6NS82_cqlnRDfm": ["polygon(15.35% 6.51%, 24.19% 2.79%, 83.72% 5.58%, 83.72% 93.95%, 24.19% 96.74%, 15.35% 94.42%)", "scale(1.000) translate(0.47%, 0.23%)"], // oceanos-de-papel
  "1KOPQDf3jWaLfjlsh49k25BU5y0r4frjC": ["polygon(18.60% 6.51%, 27.91% 2.79%, 87.44% 5.58%, 87.44% 93.95%, 27.91% 97.67%, 18.60% 93.95%)", "scale(0.991) translate(-3.02%, -0.23%)"], // pixies
  "1KQu7n4Bt6EkqFvnvAGN7NVKbLDhHqhmI": ["polygon(3.72% 2.33%, 11.63% 0.47%, 96.28% 4.65%, 96.28% 95.81%, 11.63% 99.53%, 3.72% 97.21%)", "scale(0.949) translate(0.00%, 0.00%)"], // patchwork
  "1u6FtoznA6Qzj7-Vnj2ZLJyHznYynSFEs": ["polygon(13.02% 6.05%, 78.60% 6.05%, 79.07% 91.63%, 23.26% 94.42%, 13.49% 92.56%)", "scale(1.064) translate(3.95%, -0.23%)"], // castle-combo
  "1GzRvm7BnP7ypFUBnuEVw-OC6w52Cx811": ["polygon(19.53% 6.51%, 80.00% 6.51%, 80.00% 90.70%, 28.37% 93.49%, 19.53% 92.09%)", "scale(1.081) translate(0.23%, 0.00%)"], // tichu
  "1A-OQy4BisqW4sFk8TZLSlqiPTqaZUm93": ["polygon(16.28% 5.58%, 84.19% 5.58%, 84.19% 94.42%, 16.28% 94.42%)", "scale(1.058) translate(-0.23%, 0.00%)"], // regicide
  "1x8owvWZuaFi5bIg-8BqagZbmBt61KDar": ["polygon(16.50% 5.25%, 74.25% 5.25%, 83.38% 6.00%, 77.25% 86.00%, 23.00% 94.63%, 19.75% 87.25%)", "scale(1.052) translate(0.06%, 0.06%)"], // skull-king
  "1Eu9WL5SH6Znb4De4RRelxVOcv1uC1VRR": ["polygon(6.05% 16.28%, 16.74% 15.81%, 93.95% 17.21%, 91.16% 77.21%, 88.84% 83.72%, 8.84% 75.35%)", "scale(1.069) translate(0.00%, 0.23%)"], // mindbug
  "15l4AjDkHLl_nOiKXpyiZK6ApXyLMtycF": ["polygon(13.95% 6.98%, 85.58% 6.51%, 85.58% 90.70%, 23.26% 93.02%, 13.95% 92.09%)", "scale(1.087) translate(0.23%, 0.23%)"], // cardia
  "1j8PZyIjTQjwuV6q6tdXnCyfcOXUgAQHu": ["polygon(4.65% 4.65%, 14.88% 2.79%, 94.88% 5.12%, 94.88% 91.16%, 15.35% 97.21%, 5.12% 93.49%)", "scale(0.996) translate(0.23%, 0.00%)"], // trio
  "16pfa276lMdzXuwro0aKyxViGH9jMfy7D": ["polygon(7.44% 9.30%, 20.93% 5.58%, 92.09% 9.77%, 91.16% 87.91%, 21.86% 94.42%, 8.84% 86.98%)", "scale(1.058) translate(0.23%, 0.00%)"], // polilla-tramposa
  "1FaCiBwUdvkpSQCNHmEkkIj5xFKRAqPvv": ["polygon(23.72% 18.60%, 65.12% 13.95%, 73.95% 16.28%, 73.95% 79.53%, 31.63% 89.30%, 25.12% 82.79%)", "scale(1.248) translate(1.16%, -1.63%)"], // circadia
  "1MAmZyEO95Qdqn7GiPrCBvV_D0eKz3zx1": ["polygon(49.43% 70.36%, 50.14% 58.75%, 51.00% 16.96%, 52.14% 14.29%, 54.71% 12.50%, 82.14% 12.32%, 84.14% 13.21%, 85.57% 14.82%, 87.57% 15.18%, 89.86% 16.43%, 90.43% 18.75%, 86.71% 77.14%, 81.71% 81.25%, 79.29% 83.21%, 76.43% 84.11%, 51.57% 73.93%, 50.29% 72.68%)", "scale(1.309) translate(-19.64%, 1.79%)"], // sushi-go
  "14RPS8HcTi5YzpZ79ya6PYbVqPg3EPyPK": ["polygon(16.28% 6.51%, 75.35% 5.58%, 83.72% 6.51%, 80.47% 86.05%, 22.33% 94.42%, 19.07% 84.19%)", "scale(1.058) translate(0.00%, 0.00%)"], // ten
  "1e_bi_CM0XgG2stqRe0zM_sCiEsM1bVa9": ["polygon(18.60% 6.51%, 80.93% 6.51%, 80.93% 91.16%, 27.44% 93.02%, 18.60% 91.63%)", "scale(1.087) translate(0.23%, 0.23%)"], // one-round
  "1VqbYko-yMy7j4JYdq_ixfa6ndlpqNCRg": ["polygon(19.53% 6.98%, 80.47% 6.98%, 80.47% 90.70%, 27.91% 93.02%, 19.53% 91.16%)", "scale(1.092) translate(0.00%, 0.00%)"], // codigo-secreto
  "1Zd4wvBKuDgkK2YZmdOw_ddZo7RANzLpV": ["polygon(22.79% 13.49%, 70.70% 13.49%, 75.81% 17.67%, 75.35% 86.98%, 27.44% 86.98%, 22.33% 81.40%)", "scale(1.279) translate(0.93%, -0.23%)"], // paren-la-nave
  "1lvTjTSVoG7gOfFQsyCvMCqcZWL8dto0v": ["polygon(16.28% 6.05%, 77.67% 2.33%, 85.12% 6.51%, 82.79% 90.23%, 23.26% 97.67%, 19.07% 89.77%)", "scale(0.986) translate(-0.70%, 0.00%)"], // chao-pescao
  "1_8awqpuIyj_fDsJar8IWbEtuOJ5DJg45": ["polygon(8.41% 6.98%, 18.69% 5.58%, 90.19% 6.98%, 90.65% 89.77%, 17.29% 93.95%, 8.41% 92.56%)", "scale(1.064) translate(0.47%, 0.23%)"], // caza-bombas
  "1xiM0erFNNvke1R3_8vyKNJDKFUqPfyBa": ["polygon(7.91% 6.51%, 16.74% 5.12%, 92.09% 6.98%, 92.09% 90.23%, 16.28% 94.88%, 7.91% 93.02%)", "scale(1.047) translate(0.00%, 0.00%)"], // wingspan
  "1oNAI-7CGgwyLothx3yf7lTMwUYiohv5z": ["polygon(8.84% 7.44%, 16.28% 6.51%, 90.70% 8.37%, 90.70% 88.84%, 16.28% 93.49%, 9.30% 91.16%)", "scale(1.081) translate(0.23%, 0.00%)"], // nacidos-de-la-bruma
};
const updatedCoverPhotos = new Set([
  "1HIbbxnkoavlkB3onmZzsOsujCfzZ2KRv",
  "1ryyBJGQbCcJRwcFHUUYNoL_tQ1j62tGI",
  "1x8owvWZuaFi5bIg-8BqagZbmBt61KDar"
]);

function styleCover(image, source) {
  const link = new URL(source, document.baseURI);
  if (link.hostname !== "drive.google.com" || link.pathname !== "/thumbnail") return source;
  const id = link.searchParams.get("id");
  const mask = coverMasks[id];
  if (mask) {
    image.style.clipPath = mask[0];
    image.style.transform = mask[1];
  }
  if (updatedCoverPhotos.has(id)) {
    // Un tamaño nuevo evita recuperar la miniatura anterior al reemplazo de Drive.
    link.searchParams.set("sz", link.searchParams.get("sz") === "w360" ? "w384" : "w640");
  }
  return link.href;
}

function media(url, alt, className = "", eager = false, onUnavailable, tag = "div") {
  const frame = node(tag, `media ${className}`);
  const handleUnavailable = () => {
    if (onUnavailable) {
      frame.remove();
      onUnavailable();
      return;
    }
    frame.classList.remove("pending");
    frame.classList.add("missing");
    frame.innerHTML = icon("dice");
  };
  if (!url) {
    handleUnavailable();
    return frame;
  }
  frame.classList.add("pending");
  const image = node("img");
  image.alt = alt;
  image.loading = eager ? "eager" : "lazy";
  image.decoding = "async";
  if (eager) image.fetchPriority = "high";
  image.addEventListener("load", () => frame.classList.remove("pending"), { once: true });
  const isCover = frame.classList.contains("product-media");
  const source = isCover ? styleCover(image, url) : url;
  image.addEventListener("error", () => {
    const fallback = new URL(image.src, document.baseURI);
    if (fallback.hostname === "drive.google.com" && fallback.pathname === "/thumbnail") {
      const size = fallback.searchParams.get("sz");
      fallback.searchParams.set("sz", isCover && size !== "w384" ? "w384" : "w480");
      image.addEventListener("error", handleUnavailable, { once: true });
      image.src = fallback.href;
      return;
    }
    handleUnavailable();
  }, { once: true });
  image.src = source;
  frame.append(image);
  return frame;
}

function card(game, eager = false) {
  const link = node("a", "card");
  link.href = gameRoute(game.id);
  link.dataset.game = game.id;
  const copy = node("div", "card-copy");
  copy.append(node("h3", "", game.name));
  const metadata = node("div", "metadata");
  for (const [symbol, value, label] of [
    ["people", playerCount(game), `${playerCount(game)} jugadores`],
    ["clock", duration(game), duration(game)]
  ]) {
    if (!value) continue;
    const item = node("span");
    item.innerHTML = icon(symbol);
    item.append(node("span", "", value));
    if (symbol === "people") item.append(node("span", "sr-only", " jugadores"));
    item.title = label;
    metadata.append(item);
  }
  if (metadata.childElementCount) copy.append(metadata);
  link.append(media(game.cardCover || game.cover, "", "product-media", eager), copy);
  return link;
}

function textOptions(values, property) {
  return [...new Set(values.filter(Boolean))].sort(collator.compare).map(value => ({
    value, label: value, matches: game => collator.compare(game[property], value) === 0
  }));
}

function createFilters() {
  return [
    { key: "category", title: "Categoría", options: textOptions(games.map(game => game.category), "category") },
    { key: "people", title: "Jugadores", options: [
      ...[1, 2, 3, 4, 5, 6, 7, 8].map(n => ({ value: String(n), label: `${n}`, matches: game => game.min !== null && game.min <= n && game.max >= n })),
      { value: "9+", label: "9 o más", matches: game => game.max >= 9 }
    ] },
    { key: "duration", title: "Duración", options: [
      { value: "short", label: "Hasta 30 min", matches: game => game.minutes !== null && game.minutes <= 30 },
      { value: "medium", label: "31–60 min", matches: game => (game.maxMinutes ?? game.minutes) > 30 && game.minutes <= 60 },
      { value: "long", label: "Más de 60 min", matches: game => (game.maxMinutes ?? game.minutes) > 60 }
    ] },
    { key: "age", title: "Edad del jugador más joven", options: [...new Set([6, 8, 10, 12, 14, ...games.map(game => game.age).filter(Boolean)])]
      .sort((a, b) => a - b).map(age => ({ value: String(age), label: `${age} años`, matches: game => game.age !== null && game.age <= age })) },
    { key: "difficulty", title: "Dificultad", options: textOptions(games.map(game => game.difficulty), "difficulty") }
  ];
}

function renderFields(values) {
  const groups = filters.map(({ key, title, options }) => {
    const field = node("fieldset", "filter-group");
    field.append(node("legend", "", title));
    const choices = node("div", "options");
    for (const { value, label } of [{ value: "", label: "Cualquiera" }, ...options]) {
      const choice = node("label", "option");
      const radio = node("input");
      radio.type = "radio";
      radio.name = key;
      radio.value = value;
      radio.checked = (values[key] || "") === value;
      choice.append(radio, node("span", "", label));
      choices.append(choice);
    }
    field.append(choices);
    return field;
  });
  $("filter-fields").replaceChildren(...groups);
}

function selections() {
  return filters.flatMap(({ key, options }) => {
    const option = options.find(({ value }) => value === active[key]);
    return option ? [{ ...option, key }] : [];
  });
}

function renderCatalog() {
  clearSearch.hidden = !search.value;
  const selected = selections();
  const terms = fold(search.value.trim()).split(/\s+/).filter(Boolean);
  const visible = games.filter(game => {
    const text = fold(`${game.name} ${game.category}`);
    return terms.every(term => text.includes(term)) && selected.every(option => option.matches(game));
  });
  const renderedChips = selected.map(({ key, label }) => {
    const text = key === "people" ? `${label} jugadores` : label;
    const chip = action(text, "button chip", () => {
      delete active[key];
      renderCatalog();
      (chips.querySelector("button") || trigger).focus({ preventScroll: true });
    });
    chip.setAttribute("aria-label", `Quitar filtro: ${text}`);
    chip.insertAdjacentHTML("beforeend", icon("close"));
    return chip;
  });
  chips.replaceChildren(...renderedChips);
  chips.hidden = !selected.length;
  $("filter-count").textContent = selected.length;
  $("filter-count").hidden = !selected.length;
  trigger.setAttribute("aria-label", selected.length ? `Filtros, ${selected.length} activos` : "Filtros");
  $("result-count").textContent = `${num.format(visible.length)} ${visible.length === 1 ? "juego" : "juegos"}`;
  grid.replaceChildren(...visible.map((game, index) => card(game, index < 2)));
  if (!visible.length) {
    const empty = node("div", "empty");
    const restricted = selected.length || terms.length;
    empty.append(node("strong", "", restricted ? "No encontramos juegos" : "El catálogo está vacío"));
    if (restricted) {
      empty.append(node("p", "", "Prueba otra búsqueda o ajusta los filtros."));
      empty.append(action("Ver todos los juegos", "button", () => {
        search.value = "";
        active = {};
        renderCatalog();
        search.focus({ preventScroll: true });
      }));
    }
    grid.append(empty);
  }
  grid.setAttribute("aria-busy", "false");
}

function section(title, extra) {
  const block = node("section", "detail-section");
  const heading = node("div", "section-heading");
  heading.append(node("h2", "", title));
  if (extra) heading.append(extra);
  block.append(heading);
  return block;
}

function gallerySection(game) {
  if (!game.gallery.length) return null;
  const gallery = node("div", "gallery");
  gallery.setAttribute("role", "group");
  gallery.setAttribute("aria-label", `Fotos de ${game.name}`);
  if (game.gallery.length > 1) gallery.tabIndex = 0;
  const controls = node("div", "gallery-controls");
  const move = direction => gallery.scrollBy({
    left: direction * (gallery.firstElementChild.clientWidth + parseFloat(getComputedStyle(gallery).columnGap)),
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"
  });
  const previous = action("", "icon-button", () => move(-1));
  const next = action("", "icon-button", () => move(1));
  previous.innerHTML = icon("left");
  next.innerHTML = icon("right");
  previous.setAttribute("aria-label", "Foto anterior");
  next.setAttribute("aria-label", "Foto siguiente");
  const update = () => {
    if (!gallery.childElementCount) {
      block.remove();
      return;
    }
    if (gallery.childElementCount === 1) {
      controls.remove();
      gallery.removeAttribute("tabindex");
    }
    previous.disabled = gallery.scrollLeft <= 1;
    next.disabled = gallery.scrollLeft + gallery.clientWidth >= gallery.scrollWidth - 1;
  };
  gallery.addEventListener("scroll", update, { passive: true });
  previous.disabled = true;
  if (game.gallery.length > 1) {
    controls.append(previous, next);
    requestAnimationFrame(update);
  }
  const block = section("Galería", controls);
  for (const [index, url] of game.gallery.entries()) {
    if (!url) continue;
    const label = `${game.name}, foto ${index + 1}`;
    const photo = media(url, label, "", false, update, "button");
    photo.type = "button";
    photo.setAttribute("aria-label", `Ampliar ${label}`);
    photo.setAttribute("aria-haspopup", "dialog");
    const badge = node("span", "gallery-expand");
    badge.innerHTML = icon("expand");
    photo.append(badge);
    photo.addEventListener("click", () => {
      const image = photo.querySelector("img");
      galleryLightboxImage.alt = image.alt;
      galleryLightboxImage.src = image.currentSrc || image.src;
      galleryLightbox.showModal();
    });
    gallery.append(photo);
  }
  block.append(gallery);
  return block;
}

function fullscreenControl(player) {
  const isExpanded = () => document.fullscreenElement === player || player.classList.contains("is-expanded");
  const update = () => {
    const expanded = isExpanded();
    button.innerHTML = icon(expanded ? "collapse" : "expand");
    button.setAttribute("aria-label", expanded ? "Salir de pantalla completa" : "Pantalla completa");
  };
  const button = action("", "player-fullscreen", async () => {
    if (document.fullscreenElement === player) {
      await document.exitFullscreen();
    } else if (player.classList.contains("is-expanded")) {
      player.classList.remove("is-expanded");
    } else if (document.fullscreenEnabled) {
      try {
        await player.requestFullscreen();
      } catch {
        player.classList.add("is-expanded");
      }
    } else {
      player.classList.add("is-expanded");
    }
    update();
  });
  player.addEventListener("fullscreenchange", update);
  player.addEventListener("keydown", event => {
    if (event.key === "Escape" && player.classList.contains("is-expanded")) {
      player.classList.remove("is-expanded");
      update();
    }
  });
  update();
  return button;
}

function playbackTime(seconds) {
  const total = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  const minutes = Math.floor(total / 60);
  const remainder = String(total % 60).padStart(2, "0");
  if (minutes < 60) return `${minutes}:${remainder}`;
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}:${remainder}`;
}

function videoSection(game) {
  const sectionTitle = game.demo && game.video ? "Vídeo de prueba" : "Cómo se juega";
  const block = section(sectionTitle);
  const frame = node("div", "video-frame");
  const player = node("div", "player");
  frame.append(player);
  block.append(frame);
  if (!game.video) {
    const message = game.invalidVideoLink
      ? "El enlace del vídeo no es válido."
      : "Vídeo todavía no disponible.";
    player.append(node("p", "video-note", message));
    return block;
  }

  let videoUrl = game.video.url;
  if (!videoUrl) {
    const key = config.driveVideoApiKey.trim();
    if (!key || game.video.resourceKey) {
      player.append(node("p", "video-note", "Vídeo todavía no disponible."));
      return block;
    }
    const source = new URL("https://www.googleapis.com/drive/v3/files/" + game.video.id);
    source.search = new URLSearchParams({ alt: "media", key });
    videoUrl = source.href;
  }

  const viewport = node("div", "player-viewport");
  const toolbar = node("div", "player-toolbar");
  toolbar.setAttribute("role", "group");
  toolbar.setAttribute("aria-label", "Controles del vídeo");
  const message = node("p", "player-message");
  message.setAttribute("role", "status");
  message.hidden = true;
  const feedback = node("div", "player-feedback");
  feedback.append(message);
  const fullscreen = fullscreenControl(player);
  player.append(viewport, toolbar, feedback);

  const video = node("video");
  video.inert = true;
  video.tabIndex = -1;
  video.disablePictureInPicture = true;
  video.disableRemotePlayback = true;
  video.playsInline = true;
  video.preload = "none";
  video.setAttribute("aria-label", `Vídeo explicativo de ${game.name}`);
  const loading = node("div", "player-loading");
  loading.setAttribute("role", "status");
  loading.hidden = true;
  loading.append(node("span", "sr-only", "Cargando vídeo…"));
  const poster = game.cover ? media(game.cover, "", "player-poster product-media") : null;
  viewport.append(video);
  if (poster) viewport.append(poster);
  viewport.append(loading);

  const progress = node("input", "player-progress");
  progress.type = "range";
  progress.min = "0";
  progress.max = "0";
  progress.step = "any";
  progress.value = "0";
  progress.disabled = true;
  progress.setAttribute("aria-label", "Posición del vídeo");
  const time = node("span", "player-time", "0:00");
  time.setAttribute("aria-hidden", "true");
  let scrubbing = false;

  const showMessage = text => {
    loading.hidden = true;
    message.textContent = text;
    message.hidden = !text;
  };
  const showLoading = () => {
    showMessage("");
    loading.hidden = false;
  };
  const disposeMedia = () => {
    video.pause();
    if (video.hasAttribute("src")) {
      video.removeAttribute("src");
      video.load();
    }
  };

  const renderTime = position => {
    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    const label = playbackTime(position);
    const total = playbackTime(duration);
    time.textContent = duration ? `${label} / ${total}` : label;
    progress.setAttribute("aria-valuetext", duration ? `${label} de ${total}` : label);
  };
  const syncTime = () => {
    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    progress.max = String(duration);
    progress.disabled = duration <= 0 || Boolean(video.error);
    if (scrubbing) return;
    progress.value = String(video.currentTime);
    renderTime(video.currentTime);
  };

  const showMediaError = () => {
    if (poster) poster.hidden = false;
    showMessage("No se pudo reproducir el vídeo. Toca Reproducir para reintentar.");
    progress.disabled = true;
  };
  const play = action("", "player-play", async () => {
    if (!video.paused && !video.ended) {
      video.pause();
      return;
    }
    showMessage("");
    if (!video.hasAttribute("src") || video.error) {
      video.src = videoUrl;
    }
    if (video.readyState < HTMLMediaElement.HAVE_FUTURE_DATA) showLoading();
    try {
      await video.play();
    } catch (error) {
      if (!video.isConnected || error.name === "AbortError") return;
      if (video.error || error.name === "NotSupportedError") showMediaError();
      else showMessage("Toca Reproducir para intentarlo de nuevo.");
    }
  });
  const syncPlay = () => {
    const paused = video.paused || video.ended;
    play.innerHTML = icon(paused ? "play" : "pause");
    play.setAttribute("aria-label", paused ? "Reproducir" : "Pausar");
  };
  progress.addEventListener("input", () => {
    scrubbing = true;
    renderTime(progress.valueAsNumber);
  });
  progress.addEventListener("change", () => {
    video.currentTime = progress.valueAsNumber;
    scrubbing = false;
    syncTime();
  });
  progress.addEventListener("blur", () => {
    scrubbing = false;
    syncTime();
  });
  for (const event of ["loadedmetadata", "durationchange", "timeupdate"]) {
    video.addEventListener(event, syncTime);
  }
  for (const event of ["play", "pause", "ended"]) {
    video.addEventListener(event, syncPlay);
  }
  video.addEventListener("playing", () => {
    if (poster) poster.hidden = true;
    showMessage("");
  });
  video.addEventListener("waiting", () => {
    if (!video.paused) showLoading();
  });
  video.addEventListener("pause", () => {
    if (!video.error) showMessage("");
  });
  video.addEventListener("error", showMediaError);
  syncPlay();
  toolbar.append(play, progress, time, fullscreen);
  releaseVideoPlayback = disposeMedia;
  return block;
}

function relatedGames(game) {
  const others = games.filter(item => item.id !== game.id);
  const relevance = item => Number(collator.compare(game.category, item.category) === 0) * 100
    + Number(collator.compare(game.difficulty, item.difficulty) === 0) * 20
    - (game.minutes !== null && item.minutes !== null ? Math.abs(game.minutes - item.minutes) : 0);
  return others.sort((a, b) => relevance(b) - relevance(a)).slice(0, 3);
}

function showDetail(game) {
  home.hidden = true;
  detail.hidden = false;
  detail.replaceChildren();
  const back = action("Volver al catálogo", "button back", () => {
    location.hash = returnPosition?.hash ?? "catalogo";
  });
  back.insertAdjacentHTML("afterbegin", icon("left"));
  detail.append(back);
  if (!game) {
    detail.append(node("h1", "", "Juego no disponible"));
    document.title = "Juego no disponible · Vulcania";
    back.focus({ preventScroll: true });
    return;
  }

  detail.append(media(game.cover, `Portada de ${game.name}`, "detail-cover product-media", true));
  const intro = node("div", "detail-intro");
  const title = node("h1", "", game.name);
  title.tabIndex = -1;
  intro.append(title);
  if (game.category) intro.append(node("p", "detail-category", game.category));
  const stats = node("div", "stats");
  for (const [symbol, value, label] of [
    ["people", playerCount(game), "Jugadores"], ["clock", duration(game), "Duración"],
    ["age", game.age === null ? "" : `${game.age}+`, "Edad"], ["levels", game.difficulty, "Dificultad"]
  ]) {
    if (!value) continue;
    const stat = node("div", "stat");
    stat.innerHTML = icon(symbol);
    stat.append(node("strong", "", value), node("small", "", label));
    stats.append(stat);
  }
  if (stats.childElementCount) intro.append(stats);
  if (game.description) intro.append(node("p", "description", game.description));
  detail.append(intro);
  const gallery = gallerySection(game);
  if (gallery) detail.append(gallery);
  detail.append(videoSection(game));
  const related = relatedGames(game);
  if (related.length) {
    const block = section("Juegos relacionados");
    const list = node("div", "grid");
    list.append(...related.map(item => card(item)));
    block.append(list);
    detail.append(block);
  }
  document.title = `${game.name} · Vulcania`;
  title.focus({ preventScroll: true });
}

function renderRoute() {
  if (!ready) return;
  if (location.hash.startsWith("#juego/")) {
    const hash = location.hash;
    const game = games.find(item => gameRoute(item.id) === hash);
    if (current !== hash) {
      releaseVideoPlayback();
      releaseVideoPlayback = () => {};
      showDetail(game);
      window.scrollTo(0, 0);
    }
    current = hash;
    return;
  }
  const leavingDetail = current !== null;
  releaseVideoPlayback();
  releaseVideoPlayback = () => {};
  current = null;
  detail.hidden = true;
  detail.replaceChildren();
  home.hidden = false;
  document.title = "Vulcania · Juegos de mesa";
  if (leavingDetail && returnPosition?.hash === location.hash) {
    const target = [...grid.querySelectorAll("[data-game]")].find(link => link.dataset.game === returnPosition.id);
    target?.focus({ preventScroll: true });
    window.scrollTo(0, returnPosition.y);
    returnPosition = null;
  } else if (location.hash === "#catalogo") {
    $("catalog-title").focus({ preventScroll: true });
    $("catalogo").scrollIntoView();
    returnPosition = null;
  } else if (leavingDetail) {
    $("catalog-title").focus({ preventScroll: true });
    window.scrollTo(0, 0);
    returnPosition = null;
  }
}

grid.addEventListener("click", event => {
  const link = event.target.closest("a[data-game]");
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  returnPosition = { hash: location.hash, y: window.scrollY, id: link.dataset.game };
});
search.addEventListener("input", () => { if (ready) renderCatalog(); });
clearSearch.addEventListener("click", () => {
  search.value = "";
  renderCatalog();
  search.focus({ preventScroll: true });
});
trigger.addEventListener("click", () => {
  if (!ready) return;
  renderFields(active);
  dialog.showModal();
  $("filter-fields").scrollTop = 0;
});
$("close-filters").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
$("clear-filters").addEventListener("click", () => renderFields({}));
form.addEventListener("submit", event => {
  event.preventDefault();
  active = Object.fromEntries(new FormData(form));
  dialog.close();
  renderCatalog();
});
const closeGalleryLightbox = $("close-gallery-lightbox");
closeGalleryLightbox.innerHTML = icon("close");
closeGalleryLightbox.addEventListener("click", () => galleryLightbox.close());
galleryLightbox.addEventListener("click", event => {
  if (event.target === galleryLightbox) galleryLightbox.close();
});
window.addEventListener("hashchange", () => {
  if (galleryLightbox.open) galleryLightbox.close();
  renderRoute();
});
if ("scrollRestoration" in history) history.scrollRestoration = "manual";

trigger.disabled = true;
showSkeletons();
const result = await getCatalog();
games = result.games;
$("catalog-source").textContent = result.label;
filters = createFilters();
ready = true;
trigger.disabled = false;
renderCatalog();
renderRoute();