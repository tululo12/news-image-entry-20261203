import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const source = join(here, "entry.png");
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const target = join(outDir, "entry.png");

if (!existsSync(source)) {
  console.error("entry.png tidak ditemukan di samping main.ts");
  process.exit(1);
}

const bytes = readFileSync(source);
const limit = 1024 * 1024;
if (bytes.length > limit) {
  console.error(`entry.png ${bytes.length} byte melebihi batas 1 MiB`);
  process.exit(1);
}

const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
for (let i = 0; i < signature.length; i++) {
  if (bytes[i] !== signature[i]) {
    console.error("entry.png bukan berkas PNG yang valid");
    process.exit(1);
  }
}

// IHDR adalah chunk pertama sesudah signature 8 byte: panjang (4),
// tipe "IHDR" (4), lalu lebar dan tinggi sebagai uint32 big-endian.
if (bytes.length < 24 || bytes.toString("ascii", 12, 16) !== "IHDR") {
  console.error("entry.png tidak memiliki chunk IHDR");
  process.exit(1);
}
const width = bytes.readUInt32BE(16);
const height = bytes.readUInt32BE(20);
if (width !== 1024 || height !== 1024) {
  console.error(`entry.png berukuran ${width}x${height}, harus 1024x1024`);
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
copyFileSync(source, target);
chmodSync(target, 0o644);
console.log(`entry.png tersalin (${statSync(target).size} byte, ${width}x${height})`);
