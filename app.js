import { fold, getCatalog } from "./catalog.js";

const $ = id => document.getElementById(id);
const home = $("home");
const detail = $("detail");
const grid = $("games");
const search = $("search");
const clearSearch = $("clear-search");
const dialog = $("filter-dialog");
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
const playerCount = game => game.min === game.max ? String(game.min) : `${game.min}–${game.max}`;
const duration = game => game.maxMinutes > game.minutes
  ? `${game.minutes}–${game.maxMinutes} min`
  : `${game.minutes} min`;
let games = [];
let filters = [];
let active = {};
let ready = false;
let current = null;
let returnPosition = null;
let releaseVideoPreview = () => {};

function showSkeletons() {
  for (let index = 0; index < 6; index++) {
    const card = node("div", "card loading-card");
    card.setAttribute("aria-hidden", "true");
    card.innerHTML = '<div class="media pending"></div><div class="card-copy"><div class="loading-line"></div><div class="loading-line"></div></div>';
    grid.append(card);
  }
}

function media(url, alt, className = "", eager = false) {
  const frame = node("div", `media ${className}`);
  const showPlaceholder = () => {
    frame.classList.remove("pending");
    frame.classList.add("missing");
    frame.innerHTML = icon("dice");
  };
  if (!url) {
    showPlaceholder();
    return frame;
  }
  frame.classList.add("pending");
  const image = node("img");
  image.alt = alt;
  image.loading = eager ? "eager" : "lazy";
  image.decoding = "async";
  if (eager) image.fetchPriority = "high";
  image.addEventListener("load", () => frame.classList.remove("pending"), { once: true });
  image.addEventListener("error", showPlaceholder, { once: true });
  image.src = url;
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
    const item = node("span");
    item.innerHTML = icon(symbol);
    item.append(node("span", "", value));
    if (symbol === "people") item.append(node("span", "sr-only", " jugadores"));
    item.title = label;
    metadata.append(item);
  }
  copy.append(metadata);
  link.append(media(game.cardCover || game.cover, "", game.demo ? "product-media" : "", eager), copy);
  return link;
}

function textOptions(values, property) {
  return [...new Set(values)].sort(collator.compare).map(value => ({
    value, label: value, matches: game => collator.compare(game[property], value) === 0
  }));
}

function createFilters() {
  return [
    { key: "category", title: "Categoría", options: textOptions(games.map(game => game.category), "category") },
    { key: "people", title: "Jugadores", options: [
      ...[1, 2, 3, 4, 5, 6, 7, 8].map(n => ({ value: String(n), label: `${n}`, matches: game => game.min <= n && game.max >= n })),
      { value: "9+", label: "9 o más", matches: game => game.max >= 9 }
    ] },
    { key: "duration", title: "Duración", options: [
      { value: "short", label: "Hasta 30 min", matches: game => game.minutes <= 30 },
      { value: "medium", label: "31–60 min", matches: game => (game.maxMinutes ?? game.minutes) > 30 && game.minutes <= 60 },
      { value: "long", label: "Más de 60 min", matches: game => (game.maxMinutes ?? game.minutes) > 60 }
    ] },
    { key: "age", title: "Edad del jugador más joven", options: [...new Set([6, 8, 10, 12, 14, ...games.map(game => game.age)])]
      .sort((a, b) => a - b).map(age => ({ value: String(age), label: `${age} años`, matches: game => game.age <= age })) },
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
  gallery.tabIndex = 0;
  gallery.append(...game.gallery.map((url, index) => media(url, `${game.name}, foto ${index + 1}`, game.demo ? "product-media" : "")));
  const controls = node("div", "gallery-controls");
  const move = direction => gallery.scrollBy({
    left: direction * (gallery.firstElementChild.clientWidth + 10),
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"
  });
  const previous = action("", "icon-button", () => move(-1));
  const next = action("", "icon-button", () => move(1));
  previous.innerHTML = icon("left");
  next.innerHTML = icon("right");
  previous.setAttribute("aria-label", "Foto anterior");
  next.setAttribute("aria-label", "Foto siguiente");
  const update = () => {
    previous.disabled = gallery.scrollLeft <= 1;
    next.disabled = gallery.scrollLeft + gallery.clientWidth >= gallery.scrollWidth - 1;
  };
  gallery.addEventListener("scroll", update, { passive: true });
  previous.disabled = true;
  if (game.gallery.length > 1) controls.append(previous, next);
  const block = section("Galería", controls);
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

function videoSection(game) {
  const video = section(game.demo && game.video ? "Vídeo de prueba" : "Cómo se juega");
  const frame = node("div", "video-frame");
  const player = node("div", "player");
  frame.append(player);
  video.append(frame);
  if (!game.video) {
    const message = game.invalidVideoLink
      ? "El enlace del vídeo de Google Drive no es válido."
      : "Vídeo todavía no disponible.";
    player.append(node("p", "video-note", message));
    return video;
  }

  const { id, resourceKey } = game.video;
  const source = new URL(`https://drive.google.com/file/d/${id}/preview`);
  if (resourceKey) source.searchParams.set("resourcekey", resourceKey);

  const viewport = node("div", "player-viewport");
  const loading = node("div", "video-loading", "Cargando reproductor…");
  loading.setAttribute("role", "status");
  player.append(viewport, loading);

  let slowLoad;
  const mount = () => {
    const iframe = node("iframe");
    iframe.title = game.demo ? "Vídeo de prueba del reproductor" : `Vídeo explicativo de ${game.name}`;
    iframe.allow = "fullscreen 'none'";
    iframe.sandbox.add("allow-scripts", "allow-same-origin");
    iframe.referrerPolicy = "strict-origin-when-cross-origin";
    iframe.addEventListener("load", () => {
      clearTimeout(slowLoad);
      loading.remove();
    }, { once: true });
    iframe.src = source.href;
    slowLoad = setTimeout(() => {
      loading.textContent = "El vídeo está tardando en cargar.";
    }, 12_000);
    viewport.append(iframe);
    player.append(fullscreenControl(player));
  };
  const observer = new IntersectionObserver(entries => {
    if (player.isConnected && entries.some(entry => entry.isIntersecting)) {
      observer.disconnect();
      mount();
    }
  }, { rootMargin: "0px 0px 180px" });
  observer.observe(player);
  releaseVideoPreview = () => {
    observer.disconnect();
    clearTimeout(slowLoad);
  };
  return video;
}

function relatedGames(game) {
  const others = games.filter(item => item.id !== game.id);
  const relevance = item => Number(collator.compare(game.category, item.category) === 0) * 100
    + Number(collator.compare(game.difficulty, item.difficulty) === 0) * 20
    - Math.abs(game.minutes - item.minutes);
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

  detail.append(media(game.cover, `Portada de ${game.name}`, game.demo ? "detail-cover product-media" : "detail-cover", true));
  const intro = node("div", "detail-intro");
  const title = node("h1", "", game.name);
  title.tabIndex = -1;
  intro.append(title, node("p", "detail-category", game.category));
  const stats = node("div", "stats");
  for (const [symbol, value, label] of [
    ["people", playerCount(game), "Jugadores"], ["clock", duration(game), "Duración"],
    ["age", `${game.age}+`, "Edad"], ["levels", game.difficulty, "Dificultad"]
  ]) {
    const stat = node("div", "stat");
    stat.innerHTML = icon(symbol);
    stat.append(node("strong", "", value), node("small", "", label));
    stats.append(stat);
  }
  intro.append(stats);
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
    const game = games.find(item => gameRoute(item.id) === hash || (item.legacyId && gameRoute(item.legacyId) === hash));
    if (current !== hash) {
      releaseVideoPreview();
      releaseVideoPreview = () => {};
      showDetail(game);
      window.scrollTo(0, 0);
    }
    current = hash;
    return;
  }
  const leavingDetail = current !== null;
  releaseVideoPreview();
  releaseVideoPreview = () => {};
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
window.addEventListener("hashchange", renderRoute);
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