import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "fs";
import { createHash } from "crypto";

// Descargas oficiales Agrotec servidas desde la propia web (coste cero).
// Los binarios viajan en el repo como chunks base64 (apk-chunks/) y se
// reconstruyen en cada build con verificación SHA-256.
const jobs = [
  {
    prefix: "agrotec-3.16.17.b64.",
    out: "Agrotec-3.16.17.apk",
    sha256: "2e9f5d30eff1529bac9d8d8c2e3ab98ebbda32ee3972161ef28b91ccc9e1445f",
  },
  {
    prefix: "agrotec-ios-3.0.0.b64.",
    out: "Agrotec-3.0.0-unsigned.ipa",
    sha256: "23afd775c7024e1d55430656a8fd2bb28a870e6c1cde75242e5ded5e5e209398",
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
