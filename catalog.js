import { config } from "./config.js";

const sample = [
  ["catan", "caldera", "Catan", "Estrategia", 3, 4, 60, 90, 10, "Media",
    "Construye poblados y carreteras en una isla que se monta de forma distinta en cada partida. Negocia con los demás para conseguir los recursos que te faltan y llega antes a los diez puntos.",
    "https://drive.google.com/file/d/1njhPVyc44BLDQUcDWGG_d50mxLkILXce/view?usp=sharing"],
  ["carcassonne", "bosque-errante", "Carcassonne", "Familiar", 2, 5, 35, 35, 7, "Fácil",
    "Coloca losetas para conectar caminos, levantar ciudades y ampliar el paisaje. Decide cuándo usar tus seguidores para puntuar y cuándo guardarlos para el turno siguiente.",
    "https://drive.google.com/file/d/1kt3OU_yh31zwJLGEvfgrX4vcRfKkMQHx/view?usp=drive_link"],
  ["azul", "orbita", "Azul", "Estrategia", 2, 4, 30, 45, 8, "Media",
    "Escoge azulejos de los expositores y planifica cómo colocarlos en tu tablero. Las combinaciones dan puntos, pero las piezas que te sobren se descuentan al final de la ronda.",
    "https://drive.google.com/file/d/1NqwyqyBA010tJnhQLz8gofL3SC93dzMw/view?usp=sharing"],
  ["dixit", "mercado-nocturno", "Dixit Classic", "Creatividad", 3, 8, 30, 30, 6, "Fácil",
    "Da una pista sobre una de tus cartas ilustradas. Los demás mezclan sus cartas con la tuya y votan en secreto. La pista ideal consigue que alguien acierte sin que todo el grupo lo haga."],
  ["dobble", "cristales-del-norte", "Dobble", "Fiesta", 2, 8, 15, 15, 6, "Fácil",
    "Entre dos cartas siempre hay un símbolo en común. Encuéntralo y dilo en voz alta antes que los demás, aunque cambie de tamaño o de posición."],
  ["virus", "club-misterio", "Virus!", "Cartas", 2, 6, 20, 20, 8, "Fácil",
    "Reúne cuatro órganos sanos de colores distintos. Usa medicinas para protegerlos y cartas de virus para frenar a quienes estén a punto de completar su cuerpo."]
].map(([id, legacyId, name, category, min, max, minutes, maxMinutes, age, difficulty, description, videoLink]) => {
  const cover = `assets/${id}-box.jpg`;
  const gallery = [`assets/${id}-showcase-1.jpg`, id === "carcassonne" ? cover : `assets/${id}-showcase-2.jpg`];
  return {
    id, legacyId, name, category, min, max, minutes, maxMinutes, age, difficulty, description,
    cover, cardCover: id === "virus" ? cover : `assets/${id}-card.png`, gallery, demo: true, video: videoLink ? driveFile(videoLink) : null
  };
});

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

function gamesFromCsv(csv) {
  const [header, ...rows] = csvRows(csv);
  const headings = header?.map(name => fold(name.trim())) || [];
  const required = ["id", "nombre", "categoria", "jugadores_min", "jugadores_max", "duracion", "edad", "dificultad"];
  if (!required.every(name => headings.includes(name))) throw new Error("Faltan columnas en el catálogo");
  const videoColumn = headings.includes("video") ? "video" : "video_drive";
  const seen = new Set();
  const games = [];
  for (const row of rows) {
    const read = name => (row[headings.indexOf(name)] || "").trim();
    const id = read("id");
    const name = read("nombre");
    const category = read("categoria");
    const difficulty = read("dificultad");
    const [min, max, minutes, age] = ["jugadores_min", "jugadores_max", "duracion", "edad"].map(key => Number(read(key)));
    if (!id || seen.has(id) || !name || !category || !difficulty) continue;
    if (![min, max, minutes, age].every(value => Number.isSafeInteger(value) && value > 0) || min > max) continue;
    const videoLink = read(videoColumn);
    const video = driveFile(videoLink);
    seen.add(id);
    games.push({
      id, name, category, difficulty, min, max, minutes, age,
      description: read("descripcion"),
      cover: imageUrl(read("portada"), 720),
      gallery: read("galeria").split(/[|\n]/).map(value => imageUrl(value.trim(), 960)).filter(Boolean),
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

export async function getCatalog() {
  const source = config.sheetCsvUrl.trim();
  if (!source) return { games: sample, label: "Catálogo de muestra" };
  const key = `vulcania:csv:v1:${source}`;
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
    return { games: sample, label: "Catálogo de muestra · hoja no disponible" };
  } finally {
    clearTimeout(timeout);
  }
}