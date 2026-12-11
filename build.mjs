import { copyFile, cp, mkdir, writeFile } from "node:fs/promises";
import { config } from "./config.js";

const key = (process.env.VULCANIA_DRIVE_VIDEO_API_KEY ?? "").trim();
if (process.env.VERCEL_ENV === "production" && !key) {
  throw new Error("Falta VULCANIA_DRIVE_VIDEO_API_KEY en el entorno de producción.");
}

const output = new URL("./dist/", import.meta.url);
await mkdir(output, { recursive: true });

const files = ["index.html", "styles.css", "app.js", "catalog.js", "catalogo.csv", "gallery-masks.js"];
await Promise.all([
  ...files.map(file => copyFile(new URL(file, import.meta.url), new URL(file, output))),
  cp(new URL("./assets/", import.meta.url), new URL("./assets/", output), { recursive: true }),
  writeFile(new URL("config.js", output), "export const config = "
    + JSON.stringify({ ...config, driveVideoApiKey: key }, null, 2) + ";\n")
]);
