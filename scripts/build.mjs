import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dist = resolve(root, "dist");
const data = JSON.parse(await readFile(resolve(root, "data.json"), "utf8"));

await mkdir(dist, { recursive: true });
await cp(resolve(root, "index.html"), resolve(dist, "index.html"));
await cp(resolve(root, "admin"), resolve(dist, "admin"), { recursive: true });
await cp(resolve(root, "management"), resolve(dist, "management"), { recursive: true });
await cp(resolve(root, "images"), resolve(dist, "images"), { recursive: true });
await writeFile(
  resolve(dist, "data.js"),
  `window.SITE_DATA = ${JSON.stringify(data, null, 1)};\n`,
  "utf8",
);
