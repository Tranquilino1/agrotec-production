import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "fs";
import { createHash } from "crypto";
const dir = new URL("../apk-chunks/", import.meta.url);
const files = readdirSync(dir).filter(f => f.startsWith("agrotec-3.0.b64.")).sort();
const b64 = files.map(f => readFileSync(new URL(f, dir), "utf8")).join("").replace(/\s/g, "");
const buf = Buffer.from(b64, "base64");
const sha = createHash("sha256").update(buf).digest("hex");
const expected = "e31b87055d9b68cb648a55456f5020117298e36a39a6e8e4f8cb4d4cfdeb2520";
if (sha !== expected) { console.error("APK hash mismatch", sha); process.exit(1); }
mkdirSync(new URL("../public/", import.meta.url), { recursive: true });
writeFileSync(new URL("../public/Agrotec_3.0.apk", import.meta.url), buf);
console.log("Agrotec_3.0.apk assembled", buf.length, sha);
