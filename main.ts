// The World in One Day — Thursday 3 December 2026, evening edition
// with late results (v3). Entry for make.fun campaign
// news-image-20261203.
//
// The entry is a single 1024x1024 newspaper image. This program
// publishes it: it checks the bundled entry.png really is a PNG of
// 1024x1024 pixels and at most 1 MiB, copies it into the output
// directory, then checks the copy again and confirms it matches the
// bundled file byte for byte. Node standard library only.

import { chmodSync, copyFileSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const IMAGE_WIDTH = 1024;
const IMAGE_HEIGHT = 1024;
const IMAGE_MAX_BYTES = 1024 * 1024;
const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function fail(reason: string): never {
  console.error(`entry check failed: ${reason}`);
  process.exit(1);
}

interface PngFacts {
  width: number;
  height: number;
  bytes: number;
  digest: string;
}

// Read a file and report the PNG facts the entry contract cares
// about: the 8-byte signature, the IHDR dimensions, the file size
// and a sha256 digest for the byte-identity check.
function readPngFacts(path: string): PngFacts {
  let data: Buffer;
  try {
    data = readFileSync(path);
  } catch {
    fail(`cannot read image file: ${path}`);
  }
  if (data.length < 33) {
    fail(`image is only ${data.length} bytes, too small for a PNG header: ${path}`);
  }
  for (let i = 0; i < PNG_MAGIC.length; i++) {
    if (data[i] !== PNG_MAGIC[i]) {
      fail(`PNG signature mismatch at byte ${i}: ${path}`);
    }
  }
  const firstChunk = data.toString("ascii", 12, 16);
  if (firstChunk !== "IHDR") {
    fail(`first PNG chunk is "${firstChunk}", expected "IHDR": ${path}`);
  }
  return {
    width: data.readUInt32BE(16),
    height: data.readUInt32BE(20),
    bytes: statSync(path).size,
    digest: createHash("sha256").update(data).digest("hex"),
  };
}

// The campaign accepts exactly one image size and a 1 MiB ceiling;
// anything else must stop the run before a bad file is published.
function assertWithinLimits(facts: PngFacts, path: string): void {
  if (facts.width !== IMAGE_WIDTH || facts.height !== IMAGE_HEIGHT) {
    fail(
      `image is ${facts.width}x${facts.height}, expected ${IMAGE_WIDTH}x${IMAGE_HEIGHT}: ${path}`
    );
  }
  if (facts.bytes > IMAGE_MAX_BYTES) {
    fail(`image is ${facts.bytes} bytes, over the 1 MiB limit: ${path}`);
  }
}

// Publish entry.png next to this file into the output directory.
// The output directory is a grader mount point: it is only ever
// created with mkdirSync, never removed and never chmodded. The
// copied file itself is set to 0644 so the grader, which collects
// outputs as a different user, can read it.
function publish(): void {
  const here = dirname(fileURLToPath(import.meta.url));
  const source = join(here, "entry.png");
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  const target = join(outDir, "entry.png");

  const sourceFacts = readPngFacts(source);
  assertWithinLimits(sourceFacts, source);

  mkdirSync(outDir, { recursive: true });
  copyFileSync(source, target);
  chmodSync(target, 0o644);

  // Re-check the published copy: same limits, and byte for byte the
  // same image that was validated before the copy.
  const targetFacts = readPngFacts(target);
  assertWithinLimits(targetFacts, target);
  if (targetFacts.digest !== sourceFacts.digest) {
    fail("published copy differs from the bundled entry.png");
  }

  console.log(
    `published entry.png: ${targetFacts.bytes} bytes, ${targetFacts.width}x${targetFacts.height}, sha256 ${targetFacts.digest}`
  );
}

publish();
