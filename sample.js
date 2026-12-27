import QRCode from "qrcode";
export async function ticket() {
  const canvas = document.createElement("canvas");
  canvas.width = 1400;
  canvas.height = 820;
  const g = canvas.getContext("2d"),
    ink = "#162c40";
  const rect = (x, y, w, h, c) => {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  };
  const text = (x, y, s, size, c = ink, weight = 600) => {
    g.font = weight + " " + size + "px Arial";
    g.fillStyle = c;
    g.fillText(s, x, y);
  };
  const path = (points, c) => {
    g.beginPath();
    points.forEach(([x, y]) => g.lineTo(x, y));
    g.closePath();
    g.fillStyle = c;
    g.fill();
  };
  rect(0, 0, 1400, 820, "#ffffff");
  const sky = g.createLinearGradient(0, 0, 0, 295);
  sky.addColorStop(0, "#fcc9a5");
  sky.addColorStop(1, "#fff2ce");
  rect(0, 0, 1400, 310, sky);
  g.fillStyle = "#fff3cd";
  g.beginPath();
  g.arc(1050, 156, 98, 0, Math.PI * 2);
  g.fill();
  let seed = 77;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  function ridge(base, color, trees = false) {
    const points = [];
    for (let x = 0; x <= 1400; x += 5) {
      const t = x / 200,
        i = Math.floor(t),
        y =
          base[i] +
          (base[i + 1] - base[i]) * (t - i) +
          Math.sin(x / 17) * 5 +
          rand() * 10;
      points.push([x, y]);
      if (trees) {
        const h = 12 + rand() * 39;
        path(
          [
            [x - 9, y + 6],
            [x, y - h],
            [x + 9, y + 6],
          ],
          color,
        );
      }
    }
    path([...points, [1400, 310], [0, 310]], color);
  }
  ridge([178, 132, 204, 117, 193, 224, 148, 75, 75], "#f69c71");
  ridge([143, 201, 157, 240, 209, 168, 204, 131, 131], "#de6954");
  ridge([203, 180, 217, 263, 247, 228, 169, 208, 208], "#98515a");
  ridge([205, 249, 257, 290, 275, 244, 226, 166, 166], "#41405a", true);
  ridge([242, 266, 291, 292, 298, 302, 256, 233, 233], ink, true);
  rect(0, 310, 1400, 13, ink);
  path(
    [
      [58, 94],
      [82, 45],
      [108, 94],
      [81, 76],
    ],
    ink,
  );
  text(125, 89, "Altair Air", 46);
  text(1100, 76, "BOARDING PASS", 26);
  text(58, 458, "SFO", 95);
  text(584, 458, "SEA", 95);
  text(60, 502, "San Francisco", 28, ink, 400);
  text(590, 502, "Seattle", 28, ink, 400);
  g.setLineDash([8, 10]);
  g.lineWidth = 3;
  g.strokeStyle = "#aebac0";
  g.beginPath();
  g.moveTo(290, 428);
  g.lineTo(535, 428);
  g.moveTo(990, 323);
  g.lineTo(990, 820);
  g.stroke();
  rect(358, 385, 101, 80, "white");
  g.save();
  g.translate(405, 426);
  text(-32, 24, "✈", 68, "#e75439");
  g.restore();
  for (const [x, label, value] of [
    [60, "FLIGHT", "AL 284"],
    [310, "DATE", "24 JUN"],
    [556, "GATE", "B12"],
    [799, "SEAT", "14A"],
  ]) {
    text(x, 592, label, 22, "#697680");
    text(x, 642, value, 37);
  }
  rect(60, 683, 870, 2, "#e1e4e6");
  text(60, 732, "PASSENGER EMAIL", 21, "#697680");
  text(60, 778, "alex@example.com", 34);
  text(557, 732, "PHONE", 21, "#697680");
  text(557, 778, "+1 202 555 0142", 34);
  text(1093, 397, "SCAN AT GATE", 25);
  const qr = await QRCode.toCanvas("https://example.com/ticket/AL284", {
    margin: 2,
    width: 310,
    color: { dark: ink },
  });
  g.drawImage(qr, 1040, 430);
  text(1136, 772, "X7K29P", 26);
  return {
    canvas,
    areas: [
      { x: 51, y: 741, w: 336, h: 51, label: "Email address" },
      { x: 549, y: 741, w: 281, h: 51, label: "Phone number" },
      { x: 1040, y: 430, w: 310, h: 310, label: "QR code" },
    ].map((a) => ({ ...a, on: true })),
  };
}
