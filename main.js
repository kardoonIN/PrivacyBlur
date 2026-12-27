import {
  createIcons,
  LockKeyhole,
  CircleHelp,
  ImagePlus,
  Copy,
  Download,
  SquareDashed,
  Hand,
  Undo2,
  Redo2,
  Minus,
  Plus,
  Eye,
  ScanLine,
  Mail,
  Phone,
  QrCode,
  Trash2,
  Shield,
  MapPin,
  CreditCard,
} from "lucide";
import { ticket } from "./sample.js";
import { clip, detect } from "./detect.js";
import { paint } from "./render.js";
const $ = (id) => document.getElementById(id);
const icons = () =>
  createIcons({
    icons: {
      LockKeyhole,
      CircleHelp,
      ImagePlus,
      Copy,
      Download,
      SquareDashed,
      Hand,
      Undo2,
      Redo2,
      Minus,
      Plus,
      Eye,
      ScanLine,
      Mail,
      Phone,
      QrCode,
      Trash2,
      Shield,
      MapPin,
      CreditCard,
    },
  });
const view = $("view"),
  canvas = $("image");
let src,
  areas = [],
  style = "solid",
  past = [],
  future = [],
  tool = "draw",
  gesture,
  zoom = 1,
  scale = 1,
  dx = 0,
  dy = 0,
  reveal = false,
  version = 0,
  loading = 0,
  scanning = false,
  timer;
const active = () => areas.filter((a) => a.on);
function toast(msg) {
  clearTimeout(timer);
  $("toast").textContent = msg;
  $("toast").hidden = false;
  timer = setTimeout(() => ($("toast").hidden = true), 4400);
}
function snapshot() {
  return { areas: structuredClone(areas), style };
}
function record() {
  past.push(snapshot());
  if (past.length > 60) past.shift();
  future = [];
}
function historyMove(from, to) {
  if (!from.length) return;
  to.push(snapshot());
  ({ areas, style } = from.pop());
  refresh();
}
function repaint() {
  if (!src) return;
  paint(canvas, src, reveal ? [] : areas, style);
}
function refresh() {
  reveal = false;
  gesture = null;
  repaint();
  $("undo").disabled = !past.length;
  $("redo").disabled = !future.length;
  $("count").textContent = active().length;
  $("all").textContent =
    active().length === areas.length ? "Reveal all" : "Hide all";
  $("all").disabled = !areas.length;
  $("warning").hidden = style === "solid";
  document
    .querySelectorAll("[data-style]")
    .forEach((b) => b.setAttribute("aria-pressed", b.dataset.style === style));
  const list = $("areas");
  list.replaceChildren();
  if (!areas.length) list.innerHTML = "<p>Drag on the image to add a mask.</p>";
  areas.forEach((a, i) => {
    const row = document.createElement("div");
    row.className = "area";
    const symbol =
      {
        "Email address": "mail",
        "Phone number": "phone",
        "QR code": "qr-code",
        "Street address": "map-pin",
        "Possible card number": "credit-card",
        "Manual mask": "square-dashed",
      }[a.label] || "shield";
    row.innerHTML =
      '<label><input type="checkbox"><i data-lucide="' +
      symbol +
      '"></i></label><button><i data-lucide="trash-2"></i></button>';
    row.querySelector("label").append(a.label);
    const check = row.querySelector("input");
    check.checked = a.on;
    check.onchange = () => {
      record();
      a.on = check.checked;
      refresh();
      list.children[i].querySelector("input").focus({ preventScroll: true });
    };
    const del = row.querySelector("button");
    del.setAttribute("aria-label", "Remove " + a.label);
    del.onclick = () => {
      record();
      areas.splice(i, 1);
      refresh();
    };
    row.onmouseenter = () => {
      if (gesture || reveal) return;
      repaint();
      const ctx = canvas.getContext("2d");
      ctx.strokeStyle = "#ff684d";
      ctx.lineWidth = 3 / scale;
      ctx.strokeRect(a.x, a.y, a.w, a.h);
    };
    row.onmouseleave = repaint;
    list.append(row);
  });
  icons();
}
function fit(reset = false) {
  if (!src) return;
  if (reset) {
    zoom = 1;
    dx = dy = 0;
  }
  const w = view.clientWidth,
    h = view.clientHeight;
  scale = Math.min((w * 0.9) / src.width, (h * 0.88) / src.height) * zoom;
  const W = src.width * scale,
    H = src.height * scale;
  const clamp = (v, max) => Math.max(-max, Math.min(max, v));
  dx = clamp(dx, Math.max(0, (W - w) / 2 + 12));
  dy = clamp(dy, Math.max(0, (H - h) / 2 + 12));
  Object.assign(canvas.style, {
    width: W + "px",
    height: H + "px",
    left: (w - W) / 2 + dx + "px",
    top: (h - H) / 2 + dy + "px",
  });
  $("fit").textContent = Math.round(scale * 100) + "%";
  $("minus").disabled = zoom <= 0.5;
  $("plus").disabled = zoom >= 12;
}
function setTool(t) {
  tool = t;
  canvas.style.cursor = t === "draw" ? "crosshair" : "grab";
  for (const id of ["draw", "pan"])
    $(id).setAttribute("aria-pressed", id === t);
}
function install(image, name, masks = []) {
  version++;
  src = image;
  areas = masks;
  style = "solid";
  past = [];
  future = [];
  canvas.width = image.width;
  canvas.height = image.height;
  $("filename").textContent = name;
  $("size").textContent = image.width + " × " + image.height + " px";
  $("sample").hidden = !masks.length;
  $("clear").hidden = !!masks.length;
  $("phrase").value = "";
  $("custom").open = false;
  $("status").textContent = masks.length
    ? "Sample masks applied. Review before sharing."
    : "Scan or draw masks. Always check for missed details.";
  setTool("draw");
  fit(true);
  refresh();
}
async function openFile(file) {
  if (!file) return;
  const id = ++loading;
  if (
    !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
    file.size > 32 * 1024 * 1024
  )
    return toast("Choose a PNG, JPEG or WebP up to 32 MB.");
  try {
    const bitmap = await createImageBitmap(file);
    if (id !== loading) {
      bitmap.close();
      return;
    }
    if (
      bitmap.width * bitmap.height > 24000000 ||
      Math.max(bitmap.width, bitmap.height) > 12000
    ) {
      bitmap.close();
      return toast(
        "Choose an image up to 24 megapixels and 12,000 px per side.",
      );
    }
    const img = document.createElement("canvas");
    img.width = bitmap.width;
    img.height = bitmap.height;
    img.getContext("2d").drawImage(bitmap, 0, 0);
    bitmap.close();
    install(img, file.name);
  } catch {
    toast("Cannot read this image. Try another file.");
  }
}
function add(a) {
  record();
  areas.push({ ...a, label: "Manual mask", on: true });
  refresh();
}
function point(e) {
  const b = canvas.getBoundingClientRect();
  return { x: (e.clientX - b.left) / scale, y: (e.clientY - b.top) / scale };
}
function area(e) {
  const p = point(e),
    q = gesture;
  return clip(
    {
      x: Math.min(q.x, p.x),
      y: Math.min(q.y, p.y),
      w: Math.abs(q.x - p.x),
      h: Math.abs(q.y - p.y),
    },
    src.width,
    src.height,
  );
}
canvas.onpointerdown = (e) => {
  if (e.button !== 0 || gesture || reveal) return;
  canvas.setPointerCapture(e.pointerId);
  gesture = {
    ...point(e),
    mx: e.clientX - dx,
    my: e.clientY - dy,
    id: e.pointerId,
    tool,
  };
};
canvas.onpointermove = (e) => {
  if (gesture?.id !== e.pointerId) return;
  if (gesture.tool === "pan") {
    dx = e.clientX - gesture.mx;
    dy = e.clientY - gesture.my;
    fit();
    return;
  }
  repaint();
  const a = area(e),
    g = canvas.getContext("2d");
  g.fillStyle = "#ff674b88";
  g.fillRect(a.x, a.y, a.w, a.h);
};
canvas.onpointerup = (e) => {
  if (gesture?.id !== e.pointerId) return;
  const a = area(e);
  if (gesture.tool === "draw" && a.w >= 2 && a.h >= 2) add(a);
  gesture = null;
  repaint();
};
canvas.onpointercancel = () => {
  gesture = null;
  repaint();
};
$("undo").onclick = () => historyMove(past, future);
$("redo").onclick = () => historyMove(future, past);
$("draw").onclick = () => setTool("draw");
$("pan").onclick = () => setTool("pan");
$("fit").onclick = () => fit(true);
for (const id of ["minus", "plus"])
  $(id).onclick = () => {
    zoom = Math.min(12, Math.max(0.5, zoom * (id === "plus" ? 1.4 : 1 / 1.4)));
    fit();
  };
new ResizeObserver(() => fit()).observe(view);
$("all").onclick = () => {
  record();
  const on = active().length !== areas.length;
  areas.forEach((a) => (a.on = on));
  refresh();
};
for (const b of document.querySelectorAll("[data-style]"))
  b.onclick = () => {
    if (style !== b.dataset.style) {
      record();
      style = b.dataset.style;
      refresh();
    }
  };
function hide() {
  reveal = false;
  repaint();
}
$("peek").onpointerdown = (e) => {
  $("peek").setPointerCapture(e.pointerId);
  reveal = true;
  repaint();
};
$("peek").onlostpointercapture = hide;
$("peek").onkeydown = (e) => {
  if ([" ", "Enter"].includes(e.key)) {
    reveal = true;
    repaint();
  }
};
$("peek").onkeyup = hide;
$("peek").onblur = hide;
window.onblur = hide;
document.onvisibilitychange = hide;
$("open").onclick = () => $("file").click();
$("file").onchange = (e) => {
  openFile(e.target.files[0]);
  e.target.value = "";
};
window.ondragover = (e) => {
  e.preventDefault();
  document.body.classList.add("drag");
};
window.ondragleave = () => document.body.classList.remove("drag");
window.ondrop = (e) => {
  e.preventDefault();
  document.body.classList.remove("drag");
  if (!document.querySelector("dialog[open]"))
    openFile(e.dataTransfer.files[0]);
};
window.addEventListener("paste", (e) => {
  if (!document.querySelector("dialog[open]"))
    openFile(e.clipboardData.files[0]);
});
window.onkeydown = (e) => {
  if (e.target === $("phrase")) {
    if (e.key === "Enter") $("scan").click();
    return;
  }
  if (document.querySelector("dialog[open]")) return;
  if (e.ctrlKey || e.metaKey) {
    if (e.key.toLowerCase() === "z") {
      e.preventDefault();
      $(e.shiftKey ? "redo" : "undo").click();
    }
    return;
  }
  if (e.key === "d" || e.key === "h") setTool(e.key === "d" ? "draw" : "pan");
};
$("help").onclick = () => $("guide").showModal();
$("manual").onclick = () => {
  $("fields").replaceChildren();
  for (const [key, label, max, min] of [
    ["x", "Left", src.width - 1, 0],
    ["y", "Top", src.height - 1, 0],
    ["w", "Width", src.width, 1],
    ["h", "Height", src.height, 1],
  ]) {
    const l = document.createElement("label");
    l.textContent = label;
    l.innerHTML +=
      '<input required type="number" min="' +
      min +
      '" max="' +
      max +
      '" name="' +
      key +
      '">';
    $("fields").append(l);
  }
  $("coords").showModal();
};
$("cancel").onclick = () => $("coords").close();
$("box").onsubmit = (e) => {
  e.preventDefault();
  const a = Object.fromEntries(
    [...new FormData(e.target)].map(([k, v]) => [k, Number(v)]),
  );
  if (a.x + a.w > src.width || a.y + a.h > src.height)
    return (
      box.querySelector("input").focus(),
      alert("The mask must fit inside the image.")
    );
  add(a);
  $("coords").close();
};
function setScanning(busy) {
  scanning = busy;
  for (const id of ["scan", "copy", "save", "phrase"]) $(id).disabled = busy;
}
$("scan").onclick = async () => {
  if (scanning) return;
  const id = version;
  setScanning(true);
  const status = (s) => {
    if (id === version) $("status").textContent = s;
  };
  try {
    const result = await detect(src, status, $("phrase").value);
    if (id !== version) return;
    const fresh = result.areas.filter(
      (a) =>
        !areas.some((b) => {
          const overlap = (x, w, y, h) =>
            Math.max(0, Math.min(x + w, y + h) - Math.max(x, y));
          return (
            b.on &&
            b.label === a.label &&
            overlap(a.x, a.w, b.x, b.w) * overlap(a.y, a.h, b.y, b.h) >
              0.85 * a.w * a.h
          );
        }),
    );
    if (fresh.length) {
      record();
      areas.push(...fresh);
      refresh();
    }
    status(
      (result.failed ? "Text scan unavailable. " : "") +
        fresh.length +
        " new areas. Check for missed details.",
    );
  } catch {
    status("Scan failed. Draw over sensitive details manually.");
  } finally {
    setScanning(false);
  }
};
function output() {
  if (scanning) return;
  const uncovered = areas.length - active().length;
  if (
    active().length &&
    uncovered &&
    !confirm(uncovered + " unchecked areas may be visible. Continue?")
  )
    return;
  if (
    !active().length &&
    !confirm("No masks are active. Share the unredacted image?")
  )
    return;
  if (
    style !== "solid" &&
    !confirm(
      "Blur and pixelation may reveal details. Continue without solid masks?",
    )
  )
    return;
  const result = document.createElement("canvas");
  result.width = src.width;
  result.height = src.height;
  paint(result, src, areas, style);
  return new Promise((resolve, reject) =>
    result.toBlob(
      (blob) => (blob ? resolve(blob) : reject(Error())),
      "image/png",
    ),
  );
}
$("save").onclick = async () => {
  try {
    const blob = await output();
    if (!blob) return;
    const a = document.createElement("a");
    a.download = "redacted.png";
    a.href = URL.createObjectURL(blob);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  } catch {
    toast("Export failed. Try a smaller image.");
  }
};
$("copy").onclick = async () => {
  try {
    const data = output();
    if (!data) return;
    await navigator.clipboard.write([new ClipboardItem({ "image/png": data })]);
    toast("Image copied");
  } catch {
    toast("Clipboard unavailable. Use Export PNG.");
  }
};
$("help").setAttribute("aria-label", "How it works");
icons();
const demo = await ticket();
function resetDemo() {
  loading++;
  install(demo.canvas, "boarding-pass.png", structuredClone(demo.areas));
}
$("clear").onclick = () => {
  if (confirm("Remove this image and its edit history from the editor?"))
    resetDemo();
};
$("link").onclick = async () => {
  const url = document.querySelector('link[rel="canonical"]').href;
  try {
    await navigator.clipboard.writeText(url);
    toast("Tool link copied. Your image is not included.");
  } catch {
    prompt("Copy the public tool link", url);
  }
};
resetDemo();
