import { writeFileSync, mkdirSync } from "fs";
import { createHash } from "crypto";
// Descarga Agrotec 3.1 desde la release de GitHub y la sirve desde Vercel.
const url = "https://github.com/Tranquilino1/agrotec-production/releases/download/v3.1.0/Agrotec_3.1.apk";
const expected = "6fa38788a2a733df74b11001efe90f9985bbedc635c5fd807dff2e1a86ab4589";
const res = await fetch(url, { redirect: "follow" });
if (!res.ok) { console.error("APK 3.1 download failed", res.status); process.exit(1); }
const buf = Buffer.from(await res.arrayBuffer());
const sha = createHash("sha256").update(buf).digest("hex");
if (sha !== expected) { console.error("APK 3.1 hash mismatch", sha); process.exit(1); }
mkdirSync(new URL("../public/", import.meta.url), { recursive: true });
writeFileSync(new URL("../public/Agrotec_3.1.apk", import.meta.url), buf);
console.log("Agrotec_3.1.apk assembled", buf.length, sha);
