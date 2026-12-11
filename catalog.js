import { config } from "./config.js";

export function fold(value) {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

function csvRows(csv) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  const input = csv.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (char === '"' && quoted && input[i + 1] === '"') {
      field += '"';
      i++;
    } else if (char === '"' && (quoted || field === "")) {
      quoted = !quoted;
    } else if (!quoted && (char === "," || char === "\n")) {
      row.push(field);
      field = "";
      if (char === "\n") {
        rows.push(row);
        row = [];
      }
    } else {
      field += char;
    }
  }
  if (quoted) throw new Error("CSV incompleto");
  if (row.length || field) rows.push([...row, field]);
  return rows;
}

function imageUrl(value, width) {
  if (!value) return "";
  try {
    const url = new URL(value, document.baseURI);
    if (!["https:", "http:"].includes(url.protocol)) return "";
    if (url.hostname !== "drive.google.com") return url.href;
    const file = driveFile(url.href);
    if (!file) return "";
    const thumbnail = new URL("https://drive.google.com/thumbnail");
    thumbnail.searchParams.set("id", file.id);
    thumbnail.searchParams.set("sz", `w${width}`);
    if (file.resourceKey) thumbnail.searchParams.set("resourcekey", file.resourceKey);
    return thumbnail.href;
  } catch {
    return "";
  }
}

function driveFile(value) {
  if (/^[\w-]{10,}$/.test(value)) return { id: value, resourceKey: "" };
  try {
    const url = new URL(value);
    if (url.hostname !== "drive.google.com" || url.protocol !== "https:") return null;
    const id = url.pathname.match(/^\/file\/d\/([\w-]+)(?:\/(?:view|preview|edit))?\/?$/)?.[1]
      || (["/open", "/uc", "/thumbnail"].includes(url.pathname) ? url.searchParams.get("id") : "");
    if (!id || !/^[\w-]{10,}$/.test(id)) return null;
    const resourceKey = url.searchParams.get("resourcekey") || "";
    return { id, resourceKey };
  } catch {
    return null;
  }
}

function videoSource(value) {
  const drive = driveFile(value);
  if (drive) return drive;
  try {
    const url = new URL(value);
    const site = new URL(document.baseURI);
    if (url.protocol === "https:" && !url.username && !url.password
      && url.hostname !== site.hostname && !url.hostname.endsWith(".vercel.app")
      && /\.mp4$/i.test(url.pathname)) {
      return { url: url.href };
    }
  } catch {
    // Solo se aceptan enlaces absolutos para los MP4.
  }
  return null;
}

function positiveInteger(value) {
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 ? number : null;
}

function gamesFromCsv(csv) {
  const [header, ...rows] = csvRows(csv);
  const headings = header?.map(name => fold(name.trim())) || [];
  const required = ["id", "nombre", "categoria", "jugadores_min", "jugadores_max", "duracion", "edad", "dificultad"];
  if (!required.every(name => headings.includes(name))) throw new Error("Faltan columnas en el catálogo");
  const videoColumn = headings.includes("video") ? "video" : "video_drive";
  const photoColumns = ["galeria_1", "galeria_2", "galeria_3"].filter(name => headings.includes(name));
  const seen = new Set();
  const games = [];
  for (const row of rows) {
    const read = name => (row[headings.indexOf(name)] || "").trim();
    const id = read("id");
    const name = read("nombre");
    const category = read("categoria");
    const difficulty = read("dificultad");
    const [min, max, minutes, maxMinutes, age] = ["jugadores_min", "jugadores_max", "duracion", "duracion_max", "edad"]
      .map(key => positiveInteger(read(key)));
    if (!id || seen.has(id) || !name) continue;
    const hasPlayerRange = min !== null && max !== null && min <= max;
    const videoLink = read(videoColumn);
    const video = videoSource(videoLink);
    const photos = photoColumns.length ? photoColumns.map(read) : read("galeria").split(/[|\n]/);
    seen.add(id);
    games.push({
      id, name, category, difficulty, minutes, age,
      min: hasPlayerRange ? min : null,
      max: hasPlayerRange ? max : null,
      maxMinutes: minutes !== null && maxMinutes >= minutes ? maxMinutes : minutes,
      description: read("descripcion"),
      cover: imageUrl(read("portada"), 720),
      cardCover: imageUrl(read("portada"), 360),
      gallery: photos.map(value => imageUrl(value.trim(), 800)).filter(Boolean),
      video,
      invalidVideoLink: Boolean(videoLink && !video)
    });
  }
  if (!games.length && rows.some(row => row.some(value => value.trim()))) throw new Error("No hay filas válidas");
  return games;
}

function readSheetCache(key) {
  try {
    const cached = JSON.parse(localStorage.getItem(key));
    if (typeof cached?.csv === "string" && Number.isFinite(cached.timestamp)) {
      return { ...cached, games: gamesFromCsv(cached.csv) };
    }
  } catch {
    // El catálogo sigue funcionando sin almacenamiento local.
  }
  return null;
}

async function loadLocalCatalog() {
  try {
    const response = await fetch(new URL("./catalogo.csv", import.meta.url));
    if (!response.ok) throw new Error("Copia local no disponible");
    return { games: gamesFromCsv(await response.text()), label: "Copia del catálogo de tienda" };
  } catch {
    return { games: [], label: "Catálogo no disponible" };
  }
}

export async function getCatalog() {
  const source = config.sheetCsvUrl.trim();
  if (!source) return loadLocalCatalog();
  const key = `vulcania:csv:v3:${source}`;
  const cached = readSheetCache(key);
  if (cached && Date.now() - cached.timestamp < config.cacheMinutes * 60_000) {
    return { games: cached.games, label: "Catálogo de tienda" };
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6_000);
  try {
    const response = await fetch(source, { signal: controller.signal, credentials: "omit", cache: "no-cache" });
    if (!response.ok) throw new Error("Hoja no disponible");
    const csv = await response.text();
    const games = gamesFromCsv(csv);
    try {
      localStorage.setItem(key, JSON.stringify({ timestamp: Date.now(), csv }));
    } catch {
      // Una escritura de caché fallida no impide mostrar el catálogo.
    }
    return { games, label: "Catálogo de tienda" };
  } catch {
    if (cached) return { games: cached.games, label: "Último catálogo guardado" };
    return loadLocalCatalog();
  } finally {
    clearTimeout(timeout);
  }
}