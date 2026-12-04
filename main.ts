// Entry publisher for news-image-20261203.
// Copies the bundled 1024x1024 newspaper image (entry.png) into the
// output directory after validating it, then proves the copy is
// byte-identical to the source. Node standard library only.
import { createHash } from "node:crypto";
import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  readFileSync,
  statSync,
} from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const EXPECTED_WIDTH = 1024;
const EXPECTED_HEIGHT = 1024;
const MAX_BYTES = 1024 * 1024; // 1 MiB ceiling for the entry image
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const sourcePath = fileURLToPath(new URL("./entry.png", import.meta.url));
const outputDir = process.argv[2] ?? "/output";
const targetPath = join(outputDir, "entry.png");

function sha256Hex(buf: Buffer): string {
  return createHash("sha256").update(buf).digest("hex");
}

// Validate that the file at `path` is a PNG of exactly the expected
// dimensions and within the size ceiling. Returns its size, dimensions
// and sha256 so callers can compare source and copy.
function validateEntryImage(path: string): {
  bytes: number;
  width: number;
  height: number;
  sha256: string;
} {
  const size = statSync(path).size;
  if (size > MAX_BYTES) {
    throw new Error(`entry.png is ${size} bytes, over the 1 MiB limit`);
  }
  const buf = readFileSync(path);
  if (buf.length < 24) {
    throw new Error("entry.png is too short to hold a PNG header");
  }
  for (let i = 0; i < PNG_SIGNATURE.length; i++) {
    if (buf[i] !== PNG_SIGNATURE[i]) {
      throw new Error("entry.png does not start with the PNG signature");
    }
  }
  const ihdrType = buf.toString("ascii", 12, 16);
  if (ihdrType !== "IHDR") {
    throw new Error(`first PNG chunk is ${ihdrType}, expected IHDR`);
  }
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  if (width !== EXPECTED_WIDTH || height !== EXPECTED_HEIGHT) {
    throw new Error(
      `entry.png is ${width}x${height}, expected ${EXPECTED_WIDTH}x${EXPECTED_HEIGHT}`
    );
  }
  return { bytes: size, width, height, sha256: sha256Hex(buf) };
}

// Publish the entry image: validate the bundled source, copy it into
// the output directory, then validate the copy and require it to be
// byte-identical (same sha256) to the source. The output directory is
// only created with mkdirSync; permissions are set on the copied file
// alone, never on the directory itself.
function publishEntryImage(): void {
  const source = validateEntryImage(sourcePath);

  mkdirSync(outputDir, { recursive: true });
  copyFileSync(sourcePath, targetPath);
  chmodSync(targetPath, 0o644);

  const copy = validateEntryImage(targetPath);
  if (copy.bytes !== source.bytes || copy.sha256 !== source.sha256) {
    throw new Error(
      `published copy differs from source: ${copy.sha256} vs ${source.sha256}`
    );
  }

  console.log(
    `published entry.png: ${copy.bytes} bytes, ${copy.width}x${copy.height}, sha256 ${copy.sha256}`
  );
}

try {
  publishEntryImage();
} catch (err) {
  console.error(`entry publish failed: ${(err as Error).message}`);
  process.exit(1);
}
