import jsQR from "jsqr";
import { createWorker, OEM } from "tesseract.js";

export function classify(text) {
  const t = text.trim();
  if (/@|\bemail\s*[:=]/i.test(t)) return "Email address";
  if (
    /\b(pass(word|wd|code)?|secret|token|bearer|api[ _-]?key|authorization)\s*[:= ]\s*\S+|\b(sk[-_]|gh[pousr]_|github_pat_|AKIA)[\w-]{6,}/i.test(
      t,
    )
  )
    return "Secret or password";
  if (/\b(?:\d{1,3}\s*\.\s*){3}\d{1,3}\b/.test(t)) return "IP address";
  if (
    /\b\d{1,6}\s+.{1,55}\s(?:road|rd|st|street|ave|avenue|drive|dr|lane|ln|blvd|boulevard|way|court|ct)\b|\baddress\s*:/i.test(
      t,
    )
  )
    return "Street address";
  if (/(?:\d[ -]?){13,19}/.test(t)) return "Possible card number";
  if (/(?:\d[ ().+-]*){7,}/.test(t)) return "Phone number";
  return "";
}
export function clip(a, w, h) {
  const x = Math.max(0, Math.floor(a.x)),
    y = Math.max(0, Math.floor(a.y));
  return {
    ...a,
    x,
    y,
    w: Math.min(w, Math.ceil(a.x + a.w)) - x,
    h: Math.min(h, Math.ceil(a.y + a.h)) - y,
  };
}
export async function detect(src, status, phrase = "") {
  const normalize = (text) => text.trim().replace(/\s+/g, " ").toLowerCase();
  const query = normalize(phrase);
  const surface = document.createElement("canvas");
  const scale = Math.min(2, 2400 / Math.max(src.width, src.height));
  surface.width = Math.ceil(src.width * scale);
  surface.height = Math.ceil(src.height * scale);
  const g = surface.getContext("2d", { willReadFrequently: true });
  g.fillStyle = "white";
  g.fillRect(0, 0, surface.width, surface.height);
  g.drawImage(src, 0, 0, src.width * scale, src.height * scale);
  const areas = [];
  function cover(x, y, r, b, label, pad = 9) {
    const a = clip(
      {
        x: (x - pad) / scale,
        y: (y - pad) / scale,
        w: (r - x + 2 * pad) / scale,
        h: (b - y + 2 * pad) / scale,
        label,
        on: true,
      },
      src.width,
      src.height,
    );
    if (a.w > 0 && a.h > 0) areas.push(a);
  }
  status("Checking for QR codes…");
  await new Promise((r) => setTimeout(r, 30));
  for (let i = 0; i < 8; i++) {
    const img = g.getImageData(0, 0, surface.width, surface.height);
    let code = jsQR(img.data, img.width, img.height);
    if (!code && i === 0) {
      const half = document.createElement("canvas");
      half.width = Math.floor(img.width / 2);
      half.height = Math.floor(img.height / 2);
      const ctx = half.getContext("2d");
      ctx.drawImage(surface, 0, 0, half.width, half.height);
      code = jsQR(
        ctx.getImageData(0, 0, half.width, half.height).data,
        half.width,
        half.height,
      );
      if (code)
        for (const pt of Object.values(code.location)) {
          pt.x *= 2;
          pt.y *= 2;
        }
    }
    if (!code) break;
    const corners = Object.entries(code.location)
      .filter(([key]) => key.endsWith("Corner"))
      .map(([, v]) => v);
    const xs = corners.map((p) => p.x),
      ys = corners.map((p) => p.y);
    cover(
      Math.min(...xs),
      Math.min(...ys),
      Math.max(...xs),
      Math.max(...ys),
      "QR code",
      14,
    );
    const a = areas.at(-1);
    if (!a) break;
    g.fillRect(a.x * scale, a.y * scale, a.w * scale, a.h * scale);
  }
  const root = new URL("./ocr/", location.href).href;
  let worker, timer;
  try {
    status("Loading local text recognition…");
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(Error("Timeout")), 90000);
    });
    const run = async () => {
      worker = await createWorker("eng", OEM.LSTM_ONLY, {
        workerPath: root + "worker.min.js",
        corePath: root + "core.wasm.js",
        langPath: root.slice(0, -1),
        workerBlobURL: false,
        cacheMethod: "none",
        errorHandler: () => {},
        logger: (m) => {
          if (m.status === "recognizing text")
            status("Reading text · " + Math.round(m.progress * 100) + "%");
        },
      });
      await worker.setParameters({ tessedit_pageseg_mode: "11" });
      const { data } = await worker.recognize(surface, {}, { blocks: true });
      for (const block of data.blocks || [])
        for (const p of block.paragraphs)
          for (const line of p.lines) {
            const label =
              query && normalize(line.text).includes(query)
                ? "Custom match"
                : classify(line.text);
            if (label) {
              const { x0, y0, x1, y1 } = line.bbox;
              cover(x0, y0, x1, y1, label, Math.max(9, (y1 - y0) * 0.3));
            }
          }
    };
    await Promise.race([run(), timeout]);
    return { areas };
  } catch {
    return { areas, failed: true };
  } finally {
    clearTimeout(timer);
    worker?.terminate();
  }
}
