import {
  mkdirSync,
  copyFileSync,
  writeFileSync,
  existsSync,
  readFileSync,
} from "node:fs";
mkdirSync("public/ocr", { recursive: true });
for (const [file, name] of [
  ["tesseract.js/dist/worker.min.js", "worker.min.js"],
  ["tesseract.js-core/tesseract-core-lstm.wasm.js", "core.wasm.js"],
  [
    "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
    "eng.traineddata.gz",
  ],
])
  copyFileSync("node_modules/" + file, "public/ocr/" + name);
let notices = "";
for (let pkg of [
  "lucide",
  "qrcode",
  "jsqr",
  "tesseract.js",
  "tesseract.js-core",
  "@tesseract.js-data/eng",
  "dijkstrajs",
  "wasm-feature-detect",
  "idb-keyval",
  "bmp-js",
  "is-url",
  "zlibjs",
  "jpeg-encoding",
  "regenerator-runtime",
  "tesseract.js-utils",
]) {
  const root = "node_modules/" + pkg + "/";
  const path = [
    "LICENSE",
    "LICENSE.md",
    "LICENSE.txt",
    "LICENCE",
    "LICENSE-MIT",
  ].find((p) => existsSync(root + p));
  if (path) notices += pkg + "\n" + readFileSync(root + path, "utf8") + "\n\n";
}
writeFileSync("public/ocr/notices.txt", notices);

copyFileSync("preview.png", "public/preview.png");
