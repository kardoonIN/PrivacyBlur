import { chromium } from "playwright";
import assert from "node:assert/strict";
import { preview } from "vite";
import { classify } from "./detect.js";
for (const [t, s] of [
  ["a@example.org", "Email"],
  ["555-123-4567", "Phone"],
  ["api_key: abcdef", "Secret"],
  ["Password: example", "Secret"],
  ["192.0.2.1", "IP"],
  ["123 Maple Street", "Street"],
  ["4111 1111 1111 1111", "Possible"],
  ["Nothing here", ""],
])
  assert.equal(classify(t).split(" ")[0], s);
const server = process.env.SITE
  ? null
  : await preview({ preview: { host: "127.0.0.1", port: 4182 } });
const url = process.env.SITE || server.resolvedUrls.local[0];
const browser = await chromium.launch(
  process.env.CHROME ? { channel: "chrome" } : {},
);
try {
  const p = await browser.newPage({
    viewport: { width: 1366, height: 830 },
    permissions: ["clipboard-write", "clipboard-read"],
  });
  const errors = [],
    requests = [];
  p.on("pageerror", (e) => {
    console.error(e);
    errors.push(e.message);
  });
  p.on("request", (r) => {
    if (r.url().startsWith("http")) requests.push([r.method(), r.url()]);
  });
  p.on("console", (m) => {
    if (m.type() === "error") console.error(m.text().slice(0, 200));
  });
  await p.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text) => {
          window.toolLink = text;
        },
        write: async (items) => {
          window.testPng = await items[0].getType("image/png");
        },
      },
    });
  });
  await p.goto(url);
  await p.waitForSelector(".area", { timeout: 10000 });
  if (process.env.SHOT) await p.screenshot({ path: "test-results/home.png" });
  await p.click("#scan");
  await p.waitForSelector("#scan:enabled", { timeout: 100000 });
  console.log(
    await p.innerText("#status"),
    await p.innerText("#areas"),
    requests,
  );
  assert.doesNotMatch(await p.innerText("#status"), /failed|unavailable/);

  const click = (id) => p.click("#" + id);
  const count = async (n) =>
    assert.equal(await p.innerText("#count"), String(n));
  await count(3);
  await click("all");
  await count(0);
  await click("undo");
  await count(3);
  await click("redo");
  await count(0);
  await click("all");
  await p.locator(".area button").first().click();
  await count(2);
  await click("undo");
  await p.locator(".area input").first().click();
  await count(2);
  await click("undo");
  await p.locator(".area button").last().click();
  await click("scan");
  await p.waitForSelector("#scan:enabled", { timeout: 100000 });
  console.log(await p.innerText("#status"));
  assert.match(await p.innerText("#areas"), /QR code/);
  await click("plus");
  await click("pan");
  const bounds = await p.locator("canvas").boundingBox();
  await p.mouse.move(bounds.x + 120, bounds.y + 120);
  await p.mouse.down();
  await p.mouse.move(bounds.x + 165, bounds.y + 135);
  await p.mouse.up();
  assert.notEqual((await p.locator("canvas").boundingBox()).x, bounds.x);
  await click("fit");
  await click("draw");
  await click("help");
  await p.keyboard.press("Escape");
  const sample = await p.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 960;
    c.height = 450;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = "black";
    ctx.font = "38px Arial";
    ctx.fillText("hello@example.com", 45, 80);
    ctx.fillText("Phone 202 555 0142", 45, 170);
    ctx.fillText("192.0.2.10", 45, 260);
    ctx.fillText("Password: sample123", 45, 350);
    return c.toDataURL().split(",")[1];
  });
  await p.setInputFiles("#file", {
    name: "test.png",
    mimeType: "image/png",
    buffer: Buffer.from(sample, "base64"),
  });
  await p.getByText("test.png").waitFor();
  await count(0);
  await p.click("#custom summary");
  await p.fill("#phrase", "example.com");
  await click("scan");
  assert(await p.isDisabled("#save"));
  assert(await p.isDisabled("#copy"));
  await p.waitForSelector("#scan:enabled", { timeout: 100000 });
  assert.match(await p.innerText("#areas"), /Custom match/);
  await click("undo");
  await p.fill("#phrase", "");
  await click("scan");
  await p.waitForSelector("#scan:enabled", { timeout: 100000 });
  const labels = await p.innerText("#areas");
  console.log(labels);
  assert.match(labels, /Email address/);
  assert.match(labels, /Phone number/);
  assert.match(labels, /IP address/);
  assert.match(labels, /Secret/);
  const b = await p.locator("canvas").boundingBox();
  await p.mouse.move(b.x + b.width * 0.7, b.y + b.height * 0.5);
  await p.mouse.down();
  await p.mouse.move(b.x + b.width * 0.9, b.y + b.height * 0.9);
  await p.mouse.up();
  assert.match(await p.innerText("#areas"), /Manual mask/);
  await click("manual");
  for (const [name, v] of Object.entries({ x: 0, y: 0, w: 30, h: 30 }))
    await p.fill("[name=" + name + "]", String(v));
  await p.click("#box button.primary");
  for (const type of ["pixel", "blur", "solid"])
    await p.click("[data-style=" + type + "]");
  await click("copy");
  await p.getByText("Image copied", { exact: true }).waitFor({ timeout: 5000 });
  await p.focus("#peek");
  await p.keyboard.down("Space");
  const downloaded = p.waitForEvent("download");
  await p.evaluate(() => document.getElementById("save").click());
  const d = await downloaded;
  await p.keyboard.up("Space");
  assert.equal(d.suggestedFilename(), "redacted.png");
  const bytes = await (
    await import("node:fs/promises")
  ).readFile(await d.path());
  const result = await p.evaluate(async (str) => {
    const img = new Image();
    img.src = "data:image/png;base64," + str;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = img.width;
    c.height = img.height;
    const ctx = c.getContext("2d");
    ctx.drawImage(img, 0, 0);
    return [
      img.width,
      img.height,
      ...[
        [0, 0],
        [29, 29],
        [120, 65],
        [768, 320],
        [950, 440],
      ].map(([x, y]) => [...ctx.getImageData(x, y, 1, 1).data]),
    ];
  }, bytes.toString("base64"));
  const mask = [32, 36, 43, 255];
  assert.deepEqual(result, [
    960,
    450,
    mask,
    mask,
    mask,
    mask,
    [255, 255, 255, 255],
  ]);
  await p.evaluate(() => {
    const dt = new DataTransfer();
    dt.items.add(
      new File([window.testPng], "pasted.png", { type: "image/png" }),
    );
    document.body.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true }),
    );
  });
  await p.waitForFunction(
    () => document.getElementById("count").textContent === "0",
    {},
    { timeout: 4000 },
  );
  await p.evaluate(() => {
    const dt = new DataTransfer();
    dt.items.add(new File(["broken"], "oops.png", { type: "image/png" }));
    window.dispatchEvent(new DragEvent("drop", { dataTransfer: dt }));
  });
  await p.getByText("Cannot read this image. Try another file.").waitFor();
  await click("link");
  assert.equal(
    await p.evaluate(() => window.toolLink),
    "https://kardoonin.github.io/PrivacyBlur/",
  );
  p.once("dialog", (dialog) => dialog.accept());
  await click("clear");
  await count(3);
  assert(await p.isDisabled("#undo"));
  assert(await p.isHidden("#clear"));
  await p.locator(".area input").first().click();
  let warned = false;
  p.once("dialog", (dialog) => {
    warned = dialog.message().includes("unchecked");
    return dialog.dismiss();
  });
  await click("save");
  assert(warned);
  for (const width of [320, 390, 768, 1024]) {
    await p.setViewportSize({ width, height: 760 });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  assert.deepEqual(errors, []);
  for (const [method, path] of requests) {
    assert.equal(new URL(path).origin, new URL(url).origin);
    assert.equal(method, "GET");
  }
  console.log(
    "Editor, OCR, export pixels, clipboard, layout and network checks passed",
  );
} finally {
  await browser.close();
  await server?.close();
}
