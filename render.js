export function paint(canvas, src, areas, style) {
  const g = canvas.getContext("2d");
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.drawImage(src, 0, 0);
  for (const { x, y, w, h, on } of areas) {
    if (!on) continue;
    g.save();
    // Overwrite all source pixels, including alpha, before drawing effects.
    g.fillStyle = "#20242b";
    g.fillRect(x, y, w, h);
    if (style !== "solid") {
      const small = document.createElement("canvas");
      const block = Math.max(10, Math.ceil(Math.min(w, h) / 5));
      small.width = Math.max(1, Math.floor(w / block));
      small.height = Math.max(1, Math.floor(h / block));
      small
        .getContext("2d")
        .drawImage(src, x, y, w, h, 0, 0, small.width, small.height);
      g.imageSmoothingEnabled = style === "blur";
      g.drawImage(small, x, y, w, h);
    }
    g.restore();
  }
}
