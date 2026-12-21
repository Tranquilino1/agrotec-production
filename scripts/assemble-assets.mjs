import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "fs";
import { createHash } from "crypto";
import { dirname } from "path";

// Fuentes, iconos y fotos v4 de Agrotec PRO viajan como chunks base64
// (asset-chunks/) y se reconstruyen en cada build con verificación SHA-256,
// igual que las descargas APK/iOS. Así el repo se puede actualizar por texto.
const root = new URL("../", import.meta.url);
const chunksDir = new URL("asset-chunks/", root);
const manifest = JSON.parse(readFileSync(new URL("manifest.json", chunksDir), "utf8"));

for (const job of manifest) {
  const files = readdirSync(chunksDir).filter((f) => f.startsWith(job.prefix)).sort();
  if (!files.length) { console.error(`Sin chunks para ${job.out}`); process.exit(1); }
  const b64 = files.map((f) => readFileSync(new URL(f, chunksDir), "utf8")).join("").replace(/\s/g, "");
  const buf = Buffer.from(b64, "base64");
  const sha = createHash("sha256").update(buf).digest("hex");
  if (sha !== job.sha256) { console.error(`Hash no coincide para ${job.out}`); process.exit(1); }
  const out = new URL(job.out, root);
  mkdirSync(dirname(out.pathname), { recursive: true });
  writeFileSync(out, buf);
  console.log(`${job.out} listo`, buf.length);
}
