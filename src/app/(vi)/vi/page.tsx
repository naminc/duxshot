import { Landing } from "@/components/site/landing";
import { metadata as pageMetadata } from "@/i18n/site";

export const metadata = pageMetadata("vi");
export default function Page() { return <Landing locale="vi" />; }
