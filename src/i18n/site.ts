import type { Metadata } from "next";
import { modes } from "@/config/modes";

export type Locale = "en" | "vi";
export const sections = [...modes, "templates", "projects", "about", "privacy", "terms", "docs"] as const;
export type Section = typeof sections[number];
export const origin = "https://shot.stackdux.com";
export const url = (locale: Locale, section = "") => `${locale === "vi" ? "/vi" : ""}/${section ? `${section}/` : ""}`;
export const siteText = {
  en: {
    studio: "Studio", templates: "Templates", features: "Features", about: "About", projects: "Projects", docs: "Documentation",
    open: "Open Studio", explore: "Explore templates", free: "Free", private: "Private by design", local: "Works in your browser",
    title: "Make every screenshot worth sharing.",
    description: "Turn screenshots, code snippets, and product interfaces into stunning visuals. Completely free, beautifully simple, and private by design.",
    playground: "The DuxShot difference", compare: "Drag to compare", before: "Before", after: "After",
    toolkit: "THE TOOLKIT", toolkitTitle: "Good screenshots. Great first impressions.",
    toolkitDescription: "Give your work the presentation it deserves, from a single line of code to a full product launch.",
    allTools: "View all tools", workflow: "HOW IT WORKS", workflowTitle: "From raw to ready in three steps.",
    import: "Import", importDetail: "Drop in a screenshot, paste from your clipboard, or start with a snippet of code.",
    customize: "Customize", customizeDetail: "Add a background, style your layers, or fit your work into a device frame.",
    share: "Export & share", shareDetail: "Download crisp, high-resolution images ready for your next post, portfolio, or launch.",
    privacyTitle: "Your files stay yours.", privacyCopy: "DuxShot edits images on your device. No uploads, accounts, subscriptions, or mandatory watermarks.",
    ecosystemTitle: "More from StackDux", booth: "A photo booth in your browser.", image: "Local image tools for everyday work.", stack: "Explore the StackDux ecosystem.",
    footer: "Made with care by StackDux.", privacy: "Privacy", terms: "Terms", licenses: "Licenses", theme: "Theme",
    light: "Light", dark: "Dark", system: "System", language: "Language",
  },
  vi: {
    studio: "Studio", templates: "Mẫu", features: "Tính năng", about: "Giới thiệu", projects: "Dự án", docs: "Tài liệu",
    open: "Mở Studio", explore: "Khám phá mẫu", free: "Miễn phí", private: "Ưu tiên riêng tư", local: "Chạy trong trình duyệt",
    title: "Biến mọi ảnh chụp thành tác phẩm đáng chia sẻ.",
    description: "Biến ảnh chụp màn hình, đoạn mã và giao diện sản phẩm thành hình ảnh ấn tượng. Hoàn toàn miễn phí, dễ sử dụng và ưu tiên sự riêng tư.",
    playground: "Khác biệt với DuxShot", compare: "Kéo để so sánh", before: "Trước", after: "Sau",
    toolkit: "BỘ CÔNG CỤ", toolkitTitle: "Ảnh đẹp, ấn tượng lâu.",
    toolkitDescription: "Trình bày công việc theo cách xứng đáng, từ một dòng mã đến cả buổi ra mắt sản phẩm.",
    allTools: "Xem mọi công cụ", workflow: "CÁCH SỬ DỤNG", workflowTitle: "Sẵn sàng chia sẻ chỉ sau ba bước.",
    import: "Nhập ảnh", importDetail: "Thả ảnh chụp, dán từ bộ nhớ tạm hoặc bắt đầu bằng một đoạn mã.",
    customize: "Tùy chỉnh", customizeDetail: "Thêm hình nền, định dạng lớp hoặc đặt giao diện vào khung thiết bị.",
    share: "Xuất và chia sẻ", shareDetail: "Tải ảnh độ phân giải cao cho bài đăng, hồ sơ hoặc đợt ra mắt.",
    privacyTitle: "Tệp của bạn luôn là của bạn.", privacyCopy: "DuxShot xử lý ảnh trên thiết bị. Không tải lên, không tài khoản, không đăng ký và không hình mờ bắt buộc.",
    ecosystemTitle: "Khám phá thêm từ StackDux", booth: "Buồng chụp ảnh ngay trong trình duyệt.", image: "Công cụ ảnh chạy cục bộ cho công việc hằng ngày.", stack: "Khám phá hệ sinh thái StackDux.",
    footer: "Được StackDux chăm chút.", privacy: "Quyền riêng tư", terms: "Điều khoản", licenses: "Giấy phép", theme: "Giao diện",
    light: "Sáng", dark: "Tối", system: "Hệ thống", language: "Ngôn ngữ",
  },
} as const;

export const sectionText: Record<Section, [string, string, string, string]> = {
  studio: ["DuxShot Studio", "Compose, edit, and export polished visual assets in your browser.", "DuxShot Studio", "Tạo, chỉnh sửa và xuất ảnh đẹp ngay trong trình duyệt."],
  screenshot: ["Screenshot Studio", "Give screenshots a beautiful background, generous padding, and a soft shadow.", "Studio ảnh chụp màn hình", "Thêm nền, khoảng đệm và bóng mềm cho ảnh chụp."],
  code: ["Code Screenshot Studio", "Create beautiful code screenshots with syntax highlighting and your favorite theme.", "Studio ảnh chụp mã", "Tạo ảnh chụp mã với tô màu cú pháp và giao diện yêu thích."],
  mockup: ["Device Mockup Studio", "Place screenshots into original phone, tablet, laptop, and desktop frames.", "Studio mockup thiết bị", "Đặt ảnh vào khung điện thoại, máy tính bảng, laptop và máy để bàn."],
  "browser-mockup": ["Browser Mockup Studio", "Present your website inside a customizable browser or app window.", "Studio mockup trình duyệt", "Trình bày website trong cửa sổ trình duyệt hoặc ứng dụng tùy chỉnh."],
  social: ["Social Media Studio", "Create correctly sized graphics for your favorite social platforms.", "Studio mạng xã hội", "Tạo ảnh đúng kích thước cho các mạng xã hội yêu thích."],
  showcase: ["Product Showcase Studio", "Build launch graphics with screenshots, device frames, and custom typography.", "Studio giới thiệu sản phẩm", "Tạo ảnh ra mắt với ảnh chụp, khung thiết bị và kiểu chữ tùy chỉnh."],
  templates: ["Templates", "Start with an editable design for a code snippet, product launch, website, or social post.", "Mẫu thiết kế", "Bắt đầu từ mẫu chỉnh sửa được cho đoạn mã, sản phẩm, website hoặc bài đăng."],
  projects: ["Local projects", "Reopen and manage your compositions saved in this browser.", "Dự án cục bộ", "Mở lại và quản lý các bố cục lưu trong trình duyệt."],
  about: ["About DuxShot", "DuxShot is a free, local-first creative studio from StackDux.", "Về DuxShot", "DuxShot là studio sáng tạo chạy cục bộ, miễn phí từ StackDux."],
  privacy: ["Privacy Policy", "How DuxShot handles your files, browser storage, and network access.", "Chính sách riêng tư", "Cách DuxShot xử lý tệp, bộ nhớ trình duyệt và kết nối mạng."],
  terms: ["Terms of Use", "Usage terms for DuxShot, the free browser-based screenshot studio.", "Điều khoản sử dụng", "Điều khoản sử dụng DuxShot, studio ảnh chụp miễn phí trên trình duyệt."],
  docs: ["Documentation", "Learn how to import, compose, annotate, save, and export with DuxShot.", "Tài liệu", "Tìm hiểu cách nhập, bố cục, chú thích, lưu và xuất ảnh với DuxShot."],
};

export function sectionCopy(locale: Locale, section: Section) {
  const text = sectionText[section];
  return locale === "vi" ? { title: text[2], description: text[3] } : { title: text[0], description: text[1] };
}

export function metadata(locale: Locale, section?: Section): Metadata {
  const copy = section ? sectionCopy(locale, section) : { title: siteText[locale].title, description: siteText[locale].description };
  const pageTitle = section
    ? copy.title.replace(/\bDuxShot\b/g, "").trim()
    : locale === "vi" ? "Studio ảnh chụp màn hình miễn phí" : "Free Online Screenshot Studio";
  const title = `DuxShot — ${pageTitle}`;
  const canonical = url(locale, section);
  const image = "/media/duxshot-og.png";
  return {
    metadataBase: new URL(origin), title, description: copy.description,
    alternates: { canonical, languages: { en: url("en", section), vi: url("vi", section), "x-default": url("en", section) } },
    openGraph: { type: "website", siteName: "DuxShot", title, description: copy.description, url: canonical, locale: locale === "vi" ? "vi_VN" : "en_US", images: [{ url: image, width: 1200, height: 630, alt: "DuxShot" }] },
    twitter: { card: "summary_large_image", title, description: copy.description, images: [image] },
    icons: {
      icon: { url: "/icons/icon-192.png", type: "image/png", sizes: "192x192" },
      apple: "/icons/icon-192.png",
    },
    manifest: "/manifest.webmanifest",
  };
}
