import { background, emptyProject, makeLayer, newId, type Layer, type Mode, type Project } from "./model";

export const exampleCode = [
  "export function useCanvas() {",
  "  const [zoom, setZoom] = useState(1);",
  "",
  "  const fit = (width: number) => {",
  "    setZoom(Math.min(width / 1280, 1));",
  "  };",
  "",
  "  return { zoom, fit };",
  "}",
].join("\n");

export const categories = ["Developer", "Code snippets", "Product launches", "Website showcases", "Mobile applications", "Social media", "Portfolio", "Minimal", "Dark", "Light", "Marketing", "Before and after"] as const;
type Category = typeof categories[number];
type Composition = "code" | "phone" | "browser" | "hero" | "split" | "poster" | "feature" | "duo" | "compare" | "terminal" | "laptop" | "story";
type Entry = [id: string, title: string, titleVi: string, category: Category, composition: Composition, colors: [string, string], caption: string, captionVi: string];
const entries: Entry[] = [
  ["violet-editor", "Violet Editor", "Trình soạn thảo tím", "Code snippets", "code", ["#ebe0ff", "#a17af5"], "A little better every build.", "Tốt hơn qua mỗi bản dựng."],
  ["daylight", "Daylight", "Ánh ban mai", "Mobile applications", "phone", ["#d8f6e5", "#8fcab6"], "A calmer week.", "Một tuần bình yên hơn."],
  ["orbit", "Orbit Dashboard", "Bảng điều khiển Orbit", "Website showcases", "browser", ["#ffe7d9", "#ed9e8b"], "A clearer view.", "Góc nhìn rõ ràng hơn."],
  ["launch-notes", "Launch Notes", "Ghi chú ra mắt", "Product launches", "hero", ["#e1d4ff", "#996ce6"], "Meet what’s next.", "Khám phá điều mới."],
  ["double-take", "Double Take", "Hai góc nhìn", "Before and after", "compare", ["#ffe6bc", "#f7bb80"], "Small change, big difference.", "Thay đổi nhỏ, khác biệt lớn."],
  ["midnight-build", "Midnight Build", "Bản dựng nửa đêm", "Developer", "terminal", ["#372760", "#161123"], "Built after dark.", "Hoàn thiện khi đêm xuống."],
  ["field-notes", "Field Notes", "Ghi chép thực địa", "Portfolio", "split", ["#f8edd9", "#d3ad96"], "Selected work.", "Tác phẩm chọn lọc."],
  ["clear-space", "Clear Space", "Khoảng trống", "Minimal", "laptop", ["#ebe6da", "#c8bdb6"], "Room to think.", "Không gian để suy nghĩ."],
  ["release-story", "Release Story", "Câu chuyện phát hành", "Social media", "story", ["#dcceff", "#8257e2"], "Now available.", "Đã ra mắt."],
  ["lunar", "Lunar", "Ánh trăng", "Dark", "feature", ["#35335d", "#181527"], "Designed for focus.", "Thiết kế để tập trung."],
  ["studio-light", "Studio Light", "Ánh sáng studio", "Light", "poster", ["#fdf4e3", "#e4d4f9"], "Make it clear.", "Làm mọi thứ rõ ràng."],
  ["market-pulse", "Market Pulse", "Nhịp thị trường", "Marketing", "duo", ["#eddefe", "#eb98bc"], "A new perspective.", "Một góc nhìn mới."],
  ["syntax-note", "Syntax Note", "Ghi chú cú pháp", "Code snippets", "terminal", ["#c8e8ff", "#779add"], "One function at a time.", "Từng hàm một."],
  ["pocket-pair", "Pocket Pair", "Cặp đôi bỏ túi", "Mobile applications", "duo", ["#f9e3af", "#f1a282"], "Made to move.", "Dành cho chuyển động."],
  ["open-window", "Open Window", "Cửa sổ mở", "Website showcases", "feature", ["#e1ecff", "#a6b9f1"], "Everything in view.", "Mọi thứ trong tầm mắt."],
  ["first-look", "First Look", "Cái nhìn đầu tiên", "Product launches", "story", ["#ffe2ca", "#ee967f"], "Say hello.", "Hãy chào nhau."],
  ["refined", "Refined", "Tinh chỉnh", "Before and after", "split", ["#d9eadd", "#8bb8a6"], "A closer look.", "Nhìn kỹ hơn."],
  ["pull-request", "Pull Request", "Yêu cầu hợp nhất", "Developer", "code", ["#c5e4df", "#70adbc"], "Ready for review.", "Sẵn sàng để xem xét."],
  ["case-study", "Case Study", "Nghiên cứu tình huống", "Portfolio", "hero", ["#d6d9ff", "#ac92f1"], "How it came together.", "Quá trình thực hiện."],
  ["airframe", "Airframe", "Khung nhẹ", "Minimal", "browser", ["#efedf3", "#d8cfda"], "The essentials.", "Những điều thiết yếu."],
  ["square-one", "Square One", "Điểm khởi đầu", "Social media", "poster", ["#ffeac9", "#edb1d5"], "Good things ahead.", "Điều tốt đẹp phía trước."],
  ["after-hours", "After Hours", "Sau giờ làm", "Dark", "laptop", ["#434b72", "#1d1938"], "Quietly powerful.", "Mạnh mẽ trong tĩnh lặng."],
  ["paper-fold", "Paper Fold", "Nếp gấp giấy", "Light", "compare", ["#e9f4fd", "#c4d1f1"], "Less, with purpose.", "Đơn giản, có chủ đích."],
  ["new-angle", "New Angle", "Góc nhìn mới", "Marketing", "phone", ["#ffe0ee", "#d982ae"], "See it differently.", "Nhìn theo cách khác."],
];

export type Template = { id: string; title: string; titleVi: string; category: Category; composition: Composition; colors: [string, string]; caption: string; captionVi: string };
export const templates: Template[] = entries.map(([id, title, titleVi, category, composition, colors, caption, captionVi]) =>
  ({ id, title, titleVi, category, composition, colors, caption, captionVi }));

const text = (name: string, content: string, x: number, y: number, width: number, height: number, size: number, color: string, weight = 680) =>
  makeLayer("text", { name, x, y, width, height, style: { text: content, size, color, weight, fill: "#00000000", lineHeight: 1.12 } });

const screen = (name: string, x: number, y: number, width: number, height: number, style: Partial<Layer["style"]> = {}, rotation = 0) =>
  makeLayer("browser", { name, x, y, width, height, rotation,
    style: { sample: "dashboard", fill: "#201930", color: "#d9cfee", chrome: 34, radius: 16, shadow: 32, ...style } });

const phone = (x: number, y: number, width: number, height: number, rotation = 0) =>
  makeLayer("device", { name: "Phone", x, y, width, height, rotation,
    style: { frame: "phone", sample: "mobile", fill: "#26202e", radius: 39, shadow: 30 } });

export function makeTemplate(template: Template, locale = "en"): Project {
  const { composition, colors, category } = template;
  const title = locale === "vi" ? template.titleVi : template.title;
  const caption = locale === "vi" ? template.captionVi : template.caption;
  const project = emptyProject("showcase", title);
  const dark = category === "Dark" || template.id === "midnight-build";
  const ink = dark ? "#f0e9ff" : "#211934";
  const secondary = dark ? "#cbbfe5" : "#55476e";
  project.width = 940; project.height = 640;
  project.background = background(...colors, composition === "code" || composition === "browser" ? "linear" : "procedural");
  project.background.procedural = ["hero", "phone", "duo"].includes(composition) ? "waves" : "mesh";
  project.background.angle = 132;
  switch (composition) {
    case "code":
    case "terminal": {
      project.mode = "code";
      const terminal = composition === "terminal";
      project.layers = [
        ...(terminal ? [text("Headline", caption, 70, 62, 815, 62, 48, ink)] : []),
        makeLayer("code", { name: terminal ? "Terminal snippet" : "Source code", x: terminal ? 105 : 125, y: terminal ? 151 : 87, width: terminal ? 730 : 690, height: terminal ? 407 : 466,
          style: { text: terminal ? "git status --short\ngit add src/\ngit commit -m \"Ship the new studio\"\nnpm run build" : exampleCode, font: "JetBrains Mono", filename: terminal ? "Terminal" : "use-canvas.ts", language: terminal ? "bash" : "typescript",
            size: terminal ? 26 : 24, lineHeight: 1.43, padding: 44, radius: 22, theme: terminal ? "nord" : "dracula", numbers: !terminal, shadow: 46 } }),
      ];
      break;
    }
    case "phone":
      project.mode = "mockup";
      project.layers = [
        makeLayer("shape", { name: "Accent circle", x: 300, y: 105, width: 436, height: 436, style: { shape: "ellipse", fill: "#ffffff38" } }),
        phone(362, 51, 232, 533, -9),
      ];
      if (template.id !== "daylight") project.layers.push(text("Caption", caption, 46, 245, 310, 155, 51, ink));
      break;
    case "browser":
      project.mode = "browser-mockup";
      project.layers = [screen("Website preview", 101, 99, 738, 443, template.id === "orbit" ? { sample: "report", fill: "#fbf5f1", color: "#34283b", frame: "safari" } : { frame: "minimal" })];
      break;
    case "hero":
      project.layers = [
        text("Headline", caption, 75, 59, 790, 67, 53, ink),
        screen("Product interface", 180, 170, 650, 412, {}, -4),
        makeLayer("shape", { name: "Accent disc", x: 64, y: 490, width: 100, height: 100, style: { shape: "ellipse", fill: "#ffffff50" } }),
      ];
      break;
    case "split":
      project.layers = [
        text("Headline", caption, 58, 145, 320, 215, 66, ink),
        text("Description", title, 62, 384, 320, 55, 28, secondary),
        screen("Interface detail", 407, 97, 488, 438, { sample: "editor", frame: "macos", title: "Foundry" }, 3),
      ]; break;
    case "poster":
      project.mode = "social"; project.width = 800; project.height = 800;
      project.layers = [
        makeLayer("shape", { name: "Graphic element", x: 180, y: 315, width: 460, height: 460, style: { shape: "ellipse", fill: "#ffffff57" } }),
        text("Headline", caption, 74, 70, 655, 240, 114, ink),
        screen("Detail", 156, 393, 490, 308, { sample: "report", fill: "#f8efff", color: "#362654" }, -7),
      ]; break;
    case "feature":
      project.layers = [
        screen("Background workspace", 54, 91, 772, 443, { sample: "editor", chrome: 38 }),
        screen("Floating feature card", 462, 266, 404, 307, { sample: "report", fill: "#fbf4ff", color: "#3b2a4f", frame: "windows" }, 4),
        text("Caption", caption, 69, 560, 340, 43, 27, ink),
      ]; break;
    case "duo":
      project.mode = "mockup";
      project.layers = [
        text("Headline", caption, 60, 100, 335, 137, 52, ink),
        screen("Desktop preview", 64, 268, 561, 315, { frame: "chromium" }, -3),
        phone(626, 83, 218, 494, 8),
      ]; break;
    case "compare":
      project.layers = [
        text("Headline", caption, 57, 53, 834, 74, 50, ink),
        text("Before label", locale === "vi" ? "Trước" : "Before", 60, 173, 388, 46, 26, secondary),
        text("After label", locale === "vi" ? "Sau" : "After", 488, 173, 388, 46, 26, secondary),
        screen("Before image", 54, 226, 399, 316, { frame: "frameless", sample: "report", radius: 5, shadow: 0 }),
        screen("After image", 485, 226, 399, 316, { frame: "chromium", sample: "dashboard", radius: 17 }),
      ]; break;
    case "laptop":
      project.mode = "mockup";
      project.layers = [
        text("Headline", caption, 76, 48, 795, 76, 50, ink),
        makeLayer("device", { name: "Laptop", x: 90, y: 156, width: 760, height: 405, style: { frame: "laptop", sample: "report", fill: "#262036", radius: 20, shadow: 31 } }),
      ]; break;
    case "story":
      project.mode = "social"; project.width = 600; project.height = 1000;
      project.layers = [
        text("Headline", caption, 55, 55, 490, 180, 76, ink),
        phone(165, 260, 255, 575, 9),
        text("Caption", title, 55, 899, 490, 53, 32, ink),
      ]; break;
  }
  project.export.filename = template.id;
  return project;
}

export const canvasPresets = [
  ["Instagram Post", 1080, 1080], ["Instagram Story", 1080, 1920],
  ["Facebook Post", 1200, 630], ["Facebook Cover", 1640, 624],
  ["X Post", 1600, 900], ["X Header", 1500, 500],
  ["LinkedIn Post", 1200, 627], ["LinkedIn Banner", 1584, 396],
  ["YouTube Thumbnail", 1280, 720], ["TikTok Vertical", 1080, 1920],
  ["GitHub Social Preview", 1280, 640], ["Product Hunt Gallery", 1270, 760],
  ["Open Graph", 1200, 630], ["App Store Portrait", 1320, 2868], ["4K UHD", 3840, 2160],
] as const;

export function starter(mode: Mode, locale = "en"): Project {
  const name = locale === "vi" ? "Bố cục chưa đặt tên" : "Untitled composition";
  const templateIds: Partial<Record<Mode, string>> = {
    code: "violet-editor", mockup: "daylight", "browser-mockup": "orbit", showcase: "launch-notes",
  };
  const template = templates.find(({ id }) => id === templateIds[mode]);
  const project = template ? makeTemplate(template, locale) : emptyProject(mode, name);
  project.mode = mode; project.name = name; project.export.filename = "";
  if (mode === "studio" || mode === "screenshot") {
    project.width = 1200; project.height = 800;
    project.background = background("#d9c7ff", "#9469e5", "procedural");
    project.background.procedural = "waves";
    project.layers = [screen(locale === "vi" ? "Ảnh chụp mẫu" : "Sample screenshot", 158, 143, 884, 516, { frame: "frameless", radius: 20, shadow: 44 })];
    project.layers[0].type = "screenshot";
  }
  if (mode === "social") { project.width = 1080; project.height = 1080; }
  return project;
}

export function marketingProject(id: string, locale = "en") {
  const template = templates.find((item) => item.id === id);
  if (template) return makeTemplate(template, locale);
  const project = emptyProject("screenshot", "DuxShot");
  project.width = 940; project.height = 640;
  project.background = background("#e2d4ff", "#8253de", "procedural");
  project.background.procedural = "waves";
  project.background.stops.splice(1, 0, { color: "#ba9af4", position: 0.52 });
  if (id === "duxshot-og") {
    project.width = 1200; project.height = 630;
    project.layers = [
      text("Brand", "DuxShot by StackDux", 78, 101, 435, 35, 25, "#392063", 670),
      text("Headline", "Make every\nscreenshot\nworth sharing.", 73, 176, 500, 260, 65, "#231537", 760),
      screen("Orbit dashboard", 553, 166, 565, 326, { frame: "frameless", radius: 16, shadow: 38 }, -5),
    ];
    return project;
  }
  project.layers = [screen("Orbit dashboard", 110, 131, 719, 420, { frame: "frameless", radius: 16, shadow: 41 }, -4.2)];
  if (id === "before") {
    project.background = background("#eeebf2", "#eeebf2", "solid");
    Object.assign(project.layers[0], { id: newId(), x: 110, y: 110, rotation: 0 });
    Object.assign(project.layers[0].style, { shadow: 0, radius: 0 });
  }
  return project;
}
