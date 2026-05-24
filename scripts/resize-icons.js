// scripts/resize-icons.js
// One-time script to generate the required icon sizes from assets/logo.png.
// Run via: node scripts/resize-icons.js  (or `npm run icons`)

const path = require("path");
const fs = require("fs");

let sharp;
try {
  sharp = require("sharp");
} catch {
  console.error(
    "[PROOFER] 'sharp' package not found. Run: npm install\n" +
    "Then re-run: npm run icons"
  );
  process.exit(1);
}

const SOURCE = path.resolve(__dirname, "../assets/logo.png");
const OUT_DIR = path.resolve(__dirname, "../icons");
const SIZES = [16, 32, 48, 128];

if (!fs.existsSync(SOURCE)) {
  console.error(`[PROOFER] Source image not found: ${SOURCE}`);
  process.exit(1);
}

fs.mkdirSync(OUT_DIR, { recursive: true });

(async () => {
  for (const size of SIZES) {
    const dest = path.join(OUT_DIR, `icon${size}.png`);
    await sharp(SOURCE)
      .resize(size, size, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toFile(dest);
    console.log(`[PROOFER] Generated ${dest}`);
  }
  console.log("[PROOFER] All icons generated.");
})();
