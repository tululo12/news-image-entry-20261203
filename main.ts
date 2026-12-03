// The World in One Day — Thursday 3 December 2026 (evening edition).
// Entry for make.fun campaign news-image-20261203.
//
// This program publishes the one-image newspaper: it validates the
// bundled entry.png (a 1024x1024 PNG of at most 1 MiB) and copies it,
// byte for byte, to /output/entry.png for the grader to collect.
// Node standard library only; no network, no dependencies.

import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const EXPECTED_WIDTH = 1024;
const EXPECTED_HEIGHT = 1024;
const MAX_BYTES = 1024 * 1024; // 1 MiB ceiling for the image
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function fail(message: string): never {
  console.error(`entry check failed: ${message}`);
  process.exit(1);
}

// Read the PNG header facts we care about: signature, IHDR size, bytes.
function inspectPng(path: string): { width: number; height: number; bytes: number } {
  if (!existsSync(path)) {
    fail(`missing image file: ${path}`);
  }
  const data = readFileSync(path);
  if (data.length < 33) {
    fail(`image too small to be a PNG (${data.length} bytes): ${path}`);
  }
  for (let i = 0; i < PNG_SIGNATURE.length; i++) {
    if (data[i] !== PNG_SIGNATURE[i]) {
      fail(`bad PNG signature at byte ${i}: ${path}`);
    }
  }
  const ihdrType = data.toString("ascii", 12, 16);
  if (ihdrType !== "IHDR") {
    fail(`first PNG chunk is ${ihdrType}, expected IHDR: ${path}`);
  }
  return {
    width: data.readUInt32BE(16),
    height: data.readUInt32BE(20),
    bytes: statSync(path).size,
  };
}

function assertPublishable(info: { width: number; height: number; bytes: number }, path: string): void {
  if (info.width !== EXPECTED_WIDTH || info.height !== EXPECTED_HEIGHT) {
    fail(`image is ${info.width}x${info.height}, expected ${EXPECTED_WIDTH}x${EXPECTED_HEIGHT}: ${path}`);
  }
  if (info.bytes > MAX_BYTES) {
    fail(`image is ${info.bytes} bytes, over the 1 MiB limit: ${path}`);
  }
}

// Publish: validate the bundled image, then copy it into the output
// directory. The output directory itself is only ever created with
// mkdirSync; permissions are set on the copied file alone (0644) so
// the grader, running as another user, can read it.
function publish(): void {
  const here = dirname(fileURLToPath(import.meta.url));
  const source = join(here, "entry.png");
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  const target = join(outDir, "entry.png");

  const sourceInfo = inspectPng(source);
  assertPublishable(sourceInfo, source);

  mkdirSync(outDir, { recursive: true });
  copyFileSync(source, target);
  chmodSync(target, 0o644);

  const targetInfo = inspectPng(target);
  assertPublishable(targetInfo, target);

  // The published file must be the bundled image, byte for byte.
  const sourceBytes = readFileSync(source);
  const targetBytes = readFileSync(target);
  if (!sourceBytes.equals(targetBytes)) {
    fail("published copy differs from the bundled entry.png");
  }

  console.log(
    `published entry.png: ${targetInfo.bytes} bytes, ${targetInfo.width}x${targetInfo.height}`
  );
}

publish();
