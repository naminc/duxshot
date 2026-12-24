
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { modes, type Mode } from "@/engine/model";
import { origin, sectionCopy, url, type Locale, type Section } from "@/i18n/site";
import { ArtworkGenerator } from "./artwork-generator";
import { EditorEntry } from "./editor-entry";
import { Footer, Header } from "./header";
import { Gallery, Projects } from "./library";

const pages = {
  about: [
    ["Beautiful screenshots. Effortlessly.", "Ảnh chụp đẹp, thật dễ dàng.",
      "DuxShot is a free creative studio built by StackDux. It brings screenshot styling, code screenshots, device and browser frames, annotations, and social graphics into one editor.",
      "DuxShot là studio sáng tạo miễn phí do StackDux xây dựng. Ứng dụng kết hợp tạo ảnh chụp, ảnh mã nguồn, khung thiết bị, khung trình duyệt, chú thích và ảnh mạng xã hội."],
    ["Local from the start", "Chạy cục bộ ngay từ đầu",
      "Import a screenshot, code snippet, or template. Save an editable project in your browser and export images for your portfolio, documentation, or launch.",
      "Nhập ảnh, đoạn mã hoặc mẫu. Lưu dự án chỉnh sửa được trong trình duyệt và xuất ảnh cho hồ sơ, tài liệu hoặc đợt ra mắt."],
  ],
  privacy: [
    ["Files and processing", "Tệp và xử lý",
      "Image imports, code highlighting, rendering, and exports run in the browser. DuxShot does not upload your imported images or source code, and the application does not include analytics or advertising scripts.",
      "Nhập ảnh, tô màu cú pháp, kết xuất và xuất tệp chạy trong trình duyệt. DuxShot không tải ảnh hoặc mã nguồn lên và không có mã phân tích hoặc quảng cáo."],
    ["Browser storage", "Bộ nhớ trình duyệt",
      "Projects, templates, and assets are stored in IndexedDB. Theme and preference settings use browser storage. The optional offline cache contains application resources. Clear site data in your browser to remove this local data. Export important projects before clearing it.",
      "Dự án, mẫu và ảnh được lưu trong IndexedDB. Giao diện và tùy chọn được lưu trên trình duyệt. Bộ nhớ ngoại tuyến chứa tài nguyên ứng dụng. Xóa dữ liệu trang web trong trình duyệt để xóa dữ liệu cục bộ. Hãy xuất các dự án quan trọng trước khi xóa."],
    ["Hosting and links", "Lưu trữ và liên kết",
      "Loading the site makes ordinary requests for application files. The hosting provider receives network information needed to serve those requests. External links open sites with their own privacy practices.",
      "Khi mở trang, trình duyệt yêu cầu các tệp ứng dụng. Nhà cung cấp dịch vụ lưu trữ nhận thông tin mạng cần thiết để phục vụ các yêu cầu đó. Trang bên ngoài có chính sách riêng tư riêng."],
  ],
  terms: [
    ["Using DuxShot", "Sử dụng DuxShot",
      "You can use the studio free of charge to create and export visuals. Import and share content you have permission to use. Review the licenses of the fonts and libraries if you redistribute them.",
      "Bạn có thể sử dụng studio miễn phí để tạo và xuất hình ảnh. Chỉ nhập và chia sẻ nội dung bạn có quyền sử dụng. Xem giấy phép của phông chữ và thư viện nếu bạn phân phối lại."],
    ["Keeping your work", "Giữ lại tác phẩm",
      "Save important projects as .duxshot files. Local browser data may be removed by the browser, device, or user. Keep a copy of any images you need outside this studio.",
      "Hãy lưu các dự án quan trọng dưới dạng .duxshot. Dữ liệu trình duyệt có thể bị xóa bởi trình duyệt, thiết bị hoặc người dùng. Hãy sao lưu ảnh cần thiết bên ngoài studio."],
  ],
  docs: [
    ["Import and compose", "Nhập và bố cục",
      "Drop, paste, or select a PNG, JPEG, WebP, GIF, or simple self-contained SVG. Imports are rasterized locally. Use Layers to select and reorder objects. Hold Shift to select multiple layers, or use the Inspector to enter exact positions and sizes.",
      "Thả, dán hoặc chọn PNG, JPEG, WebP, GIF hoặc SVG đơn giản. Ảnh được raster hóa cục bộ. Dùng bảng Lớp để chọn và sắp xếp. Giữ Shift để chọn nhiều lớp hoặc nhập vị trí, kích thước chính xác trong Thuộc tính."],
    ["Typography and frames", "Kiểu chữ và khung",
      "Open Code Studio and edit the selected code layer in the Inspector. Choose a language, theme, and font. Add a browser or device frame through the layer menu and use Replace image to swap its content.",
      "Mở Studio mã và sửa lớp mã đã chọn trong Thuộc tính. Chọn ngôn ngữ, giao diện và phông chữ. Thêm khung trình duyệt hoặc thiết bị rồi dùng Thay ảnh."],
    ["Redaction", "Che thông tin",
      "Use Solid redaction for information you need to hide. Check the exported PNG, JPEG, or WebP before sharing it. Editable project files retain the original image. Blur and pixelation are decorative.",
      "Dùng Che phủ đặc để ẩn thông tin. Kiểm tra PNG, JPEG hoặc WebP đã xuất trước khi chia sẻ. Tệp dự án giữ ảnh gốc. Làm mờ và pixel hóa chỉ là trang trí."],
    ["Export and recover", "Xuất và khôi phục",
      "Use Export to set resolution, format, and quality, or save multiple formats in a ZIP. PNG and supported WebP can retain transparency. SVG is available for compatible shapes. Use Project file to save an editable backup.",
      "Dùng Xuất ảnh để đặt độ phân giải, định dạng và chất lượng hoặc lưu nhiều định dạng trong ZIP. PNG và WebP được hỗ trợ giữ độ trong suốt. SVG dùng cho hình vector tương thích. Tải tệp dự án để sao lưu."],
    ["Offline editing", "Chỉnh sửa ngoại tuyến",
      "The installed site can reuse cached pages, fonts, and editor resources. Visit the routes, code languages, and themes you plan to use while online before relying on them offline. Recent projects remain on the current browser profile.",
      "Trang web có thể dùng lại trang, phông chữ và công cụ đã được lưu đệm. Hãy mở các trang, ngôn ngữ mã và giao diện cần dùng khi còn trực tuyến. Dự án gần đây được lưu trong hồ sơ trình duyệt hiện tại."],
  ],
} as const;

export function PublicPage({ locale, section }: { locale: Locale; section: Section }) {
  const copy = sectionCopy(locale, section);
  const breadcrumb = <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
    "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "DuxShot", item: origin + url(locale) },
      { "@type": "ListItem", position: 2, name: copy.title, item: origin + url(locale, section) },
    ],
  }) }} />;
  if ((modes as readonly string[]).includes(section)) return <>{breadcrumb}<noscript>{copy.description}</noscript><EditorEntry mode={section as Mode} locale={locale} /></>;
  const vi = locale === "vi";
  return <>{breadcrumb}<Header locale={locale} section={section} />
    <main className="site-shell inner-page" id="main-content">
      <div className="inner-intro"><Link href={url(locale)}>DuxShot</Link><h1>{copy.title}</h1><p>{copy.description}</p></div>
      {section === "templates" ? <Gallery locale={locale} /> : section === "projects" ? <Projects locale={locale} /> :
        <div className="prose-page">
          {pages[section as keyof typeof pages]?.map(([enTitle, viTitle, enCopy, viCopy]) => <section key={enTitle}><h2>{vi ? viTitle : enTitle}</h2><p>{vi ? viCopy : enCopy}</p></section>)}
          {section === "docs" && <>
            <section><h2>{vi ? "Câu hỏi thường gặp" : "Frequently asked questions"}</h2>
              <details><summary>{vi ? "DuxShot có miễn phí không?" : "Is DuxShot free?"}</summary><p>{vi ? "Có. Studio không yêu cầu tài khoản, đăng ký hoặc hình mờ." : "Yes. DuxShot has no account, subscription, or mandatory watermark."}</p></details>
              <details><summary>{vi ? "Có thể chụp từ URL không?" : "Can I capture a website from its URL?"}</summary><p>{vi ? "Chụp màn hình trong trình duyệt rồi nhập vào khung trình duyệt của DuxShot." : "Capture the website in your browser and import the screenshot into a browser frame."}</p></details>
            </section>
            <section id="licenses"><h2>{vi ? "Giấy phép bên thứ ba" : "Third-party licenses"}</h2>
              <p>{vi ? "DuxShot sử dụng thư viện mã nguồn mở và phông chữ theo SIL Open Font License." : "DuxShot uses open-source libraries and fonts licensed under the SIL Open Font License."}</p>
              <a href="/licenses/third-party.txt">{vi ? "Xem thông báo giấy phép" : "View license notices"}</a></section>
            {process.env.NODE_ENV === "development" && <ArtworkGenerator />}
          </>}
          <Button variant="primary" asChild><Link href={url(locale, "studio")}>{vi ? "Mở Studio" : "Open Studio"}<ArrowRight size={16} /></Link></Button>
        </div>}
    </main><Footer locale={locale} /></>;
}
