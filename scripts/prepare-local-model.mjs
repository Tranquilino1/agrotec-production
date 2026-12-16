import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "fs";
import { createHash } from "crypto";
// Ensambla el modelo local ONNX (DrUkachi/ktt-crop-disease-classifier, MIT)
// desde chunks base64 versionados en el repo y verifica su hash.
const dir = new URL("../model-chunks/", import.meta.url);
const files = readdirSync(dir).filter((f) => f.startsWith("agrotec-local.b64.")).sort();
if (files.length === 0) { console.error("No model chunks found"); process.exit(1); }
const b64 = files.map((f) => readFileSync(new URL(f, dir), "utf8")).join("").replace(/\s/g, "");
const buf = Buffer.from(b64, "base64");
const sha = createHash("sha256").update(buf).digest("hex");
const expected = "d00355a27089622d486d6de379474f7b99b424928be5c7ac96bf8f7953ff74c8";
if (sha !== expected) { console.error("Local model hash mismatch", sha); process.exit(1); }
mkdirSync(new URL("../models/", import.meta.url), { recursive: true });
writeFileSync(new URL("../models/agrotec-local.onnx", import.meta.url), buf);
console.log("agrotec-local.onnx assembled", buf.length, sha);
