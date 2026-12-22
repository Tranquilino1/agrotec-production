import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "fs";
import { createHash } from "crypto";

// Descargas oficiales Agrotec servidas desde la propia web (coste cero).
// Los binarios viajan en el repo como chunks base64 (apk-chunks/) y se
// reconstruyen en cada build con verificación SHA-256.
const jobs = [
  {
    prefix: "agrotec-3.16.22.b64.",
    out: "Agrotec-3.16.22.apk",
    sha256: "1aae4de0d160789140ee29c366f29fa573a284eae6d622c1a07dcd6afd4a6b7c",
  },
  {
    prefix: "agrotec-ios-3.16.18.b64.",
    out: "Agrotec-3.16.18-unsigned.ipa",
    sha256: "8d2015c76e1a437cf10a4b6c9c92baf6e2d2dd35e32f8970e2fb231a563c5522",
  },
];

const chunksDir = new URL("../apk-chunks/", import.meta.url);
const outDir = new URL("../public/descargas/", import.meta.url);
mkdirSync(outDir, { recursive: true });

for (const job of jobs) {
  const files = readdirSync(chunksDir).filter((f) => f.startsWith(job.prefix)).sort();
  if (!files.length) {
    console.error(`Sin chunks para ${job.out}`);
    process.exit(1);
  }
  const b64 = files.map((f) => readFileSync(new URL(f, chunksDir), "utf8")).join("").replace(/\s/g, "");
  const buf = Buffer.from(b64, "base64");
  const sha = createHash("sha256").update(buf).digest("hex");
  if (sha !== job.sha256) {
    console.error(`Hash no coincide para ${job.out}: ${sha}`);
    process.exit(1);
  }
  writeFileSync(new URL(job.out, outDir), buf);
  console.log(`${job.out} listo`, buf.length, sha);
}
