export type Paint = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export function box(ctx: Paint, x: number, y: number, width: number, height: number, radius: number, color?: string) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, Math.max(0, Math.min(radius, Math.abs(width) / 2, Math.abs(height) / 2)));
  if (color) {
    ctx.fillStyle = color;
    ctx.fill();
  }
}

export function write(ctx: Paint, text: string, x: number, y: number, size: number, color: string, weight = 500) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px "Geist Variable", Arial, sans-serif`;
  ctx.fillText(text, x, y);
}

function bars(ctx: Paint, x: number, y: number, width: number, height: number) {
  const values = [22, 38, 31, 53, 44, 69, 51, 71, 61, 87, 76, 99, 87, 111, 97, 115, 104, 130];
  const step = width / values.length;
  values.forEach((value, i) => {
    const bar = value / 130 * height;
    box(ctx, x + i * step, y + height - bar, step * 0.64, bar, 4, i === 14 || i === 17 ? "#a88cff" : i % 3 === 0 ? "#6744c8" : "#503694");
  });
}

/** Original demo UI. Drawn locally and shared by the landing examples and the editor. */
export function sampleArtwork(ctx: Paint, sample: string, width: number, height: number) {
  if (sample === "none") {
    box(ctx, 0, 0, width, height, 0, "#e9e4f5");
    ctx.save();
    ctx.textAlign = "center";
    write(ctx, "Add an image", width / 2, height / 2, Math.min(28, width / 8), "#67597f");
    ctx.restore();
    return;
  }
  const mobile = sample === "mobile";
  const light = sample === "report";
  const w = mobile ? 340 : 860;
  const h = mobile ? 640 : 514;
  ctx.save();
  ctx.scale(width / w, height / h);
  if (mobile) {
    box(ctx, 0, 0, w, h, 0, "#f6f4ff");
    write(ctx, "9:41", 23, 30, 15, "#251946", 700);
    write(ctx, "•••", 285, 30, 17, "#251946", 700);
    write(ctx, "Daylight", 22, 79, 28, "#251946", 750);
    write(ctx, "Your weekly focus", 22, 110, 15, "#605676");
    const gradient = ctx.createLinearGradient(30, 132, 315, 360);
    gradient.addColorStop(0, "#6849d9"); gradient.addColorStop(1, "#aa83f8");
    box(ctx, 22, 130, 296, 228, 24);
    ctx.fillStyle = gradient; ctx.fill();
    ctx.save(); box(ctx, 22, 130, 296, 228, 24); ctx.clip();
    for (let i = 0; i < 12; i++) {
      ctx.beginPath(); ctx.ellipse(285, 263, 62 + i * 10, 35 + i * 9, -0.8, 0, Math.PI * 2);
      ctx.strokeStyle = "#eee5ff55"; ctx.stroke();
    }
    ctx.restore();
    write(ctx, "FOCUS SCORE", 42, 180, 13, "#e9ddff", 650);
    write(ctx, "84", 40, 244, 61, "#ffffff", 720);
    write(ctx, "+12 this week", 44, 300, 15, "#fff");
    write(ctx, "This week", 23, 407, 21, "#251946", 720);
    box(ctx, 22, 428, 296, 152, 18, "#ffffff");
    bars(ctx, 40, 450, 267, 101);
    ctx.restore();
    return;
  }
  const ink = light ? "#241d38" : "#e8e5f3";
  const soft = light ? "#6b617d" : "#9993ae";
  const edge = light ? "#e6e1ee" : "#2d273c";
  const card = light ? "#ffffff" : "#1a1627";
  box(ctx, 0, 0, w, h, 0, light ? "#f4f1fa" : "#13101e");
  box(ctx, 0, 0, 156, h, 0, light ? "#faf8ff" : "#191525");
  box(ctx, 21, 24, 28, 28, 7, "#8d65f3");
  ctx.strokeStyle = "#faf4ff"; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.ellipse(35, 38, 10, 4, -0.7, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(35, 38, 4, 0, Math.PI * 2); ctx.stroke();
  write(ctx, sample === "editor" ? "Foundry" : "Orbit", 57, 44, 17, ink, 740);
  write(ctx, "WORKSPACE", 21, 87, 9, soft, 650);
  const menu = ["Overview", "Activity", "Audience", "Reports", "Settings"];
  menu.forEach((name, i) => {
    const y = 104 + i * 35;
    if (i === 0) box(ctx, 12, y, 131, 29, 6, light ? "#e9e0fc" : "#2e214b");
    ctx.strokeStyle = i ? soft : "#ab8cf9"; ctx.lineWidth = 1.1;
    box(ctx, 23, y + 8, 11, 11, 2); ctx.stroke();
    write(ctx, name, 45, y + 19, 11, i ? soft : light ? "#5935ab" : "#cbb4ff", 550);
  });
  box(ctx, 19, 461, 25, 25, 12, "#7551b6");
  write(ctx, "JD", 24, 478, 11, "#fff", 700);
  write(ctx, "Jamie Davis", 51, 478, 10, ink, 650);
  write(ctx, sample === "editor" ? "Project overview" : "Overview", 180, 53, 30, ink, 720);
  write(ctx, "Here’s what’s happening with your workspace.", 181, 76, 12, soft);
  box(ctx, 720, 32, 116, 31, 7, card); ctx.strokeStyle = edge; ctx.stroke();
  write(ctx, "Last 30 days  ⌄", 732, 52, 11, ink);
  const stats = [["Total views", "24.8K", "+12.5%"], ["Active users", "1,429", "+8.2%"], ["Conversion", "4.86%", "+2.4%"]];
  stats.forEach(([label, number, change], i) => {
    const x = 180 + i * 222;
    box(ctx, x, 101, 212, 95, 8, card); ctx.strokeStyle = edge; ctx.stroke();
    write(ctx, label, x + 15, 127, 11, soft);
    write(ctx, number, x + 15, 161, 25, ink, 720);
    write(ctx, change, x + 143, 159, 10, light ? "#176247" : "#8de0ba", 630);
  });
  box(ctx, 180, 210, 656, 280, 9, card); ctx.strokeStyle = edge; ctx.stroke();
  write(ctx, "Visitor activity", 198, 239, 15, ink, 680);
  write(ctx, "Daily views across all sources", 198, 258, 10, soft);
  for (let i = 0; i < 5; i++) {
    const y = 294 + i * 36;
    ctx.beginPath(); ctx.moveTo(231, y); ctx.lineTo(811, y); ctx.strokeStyle = edge; ctx.stroke();
    write(ctx, String(400 - i * 100), 198, y + 3, 9, soft);
  }
  bars(ctx, 240, 287, 564, 150);
  ["May 01", "May 05", "May 10", "May 15", "May 20", "May 25"].forEach((day, i) => write(ctx, day, 235 + i * 103, 464, 9, soft));
  ctx.restore();
}

export function ribbonArtwork(ctx: Paint, width: number, height: number, color = "#f3eaff") {
  ctx.save();
  ctx.scale(width / 900, height / 640);
  ctx.strokeStyle = color;
  ctx.lineWidth = 0.85;
  for (let i = 0; i < 27; i++) {
    ctx.beginPath();
    ctx.moveTo(-110, 555 - i * 6);
    ctx.bezierCurveTo(222, 985 - i * 13, 566, 176 - i * 4, 334 + i * 12, 185 - i * 9);
    ctx.bezierCurveTo(45 + i * 7, 199 - i * 11, 601 + i * 19, 676 + i * 2, 1080, 167 + i * 8);
    ctx.stroke();
  }
  ctx.restore();
}
