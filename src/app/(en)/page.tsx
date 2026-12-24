import { Landing } from "@/components/site/landing";
import { metadata as pageMetadata } from "@/i18n/site";

export const metadata = pageMetadata("en");
export default function Page() { return <Landing locale="en" />; }
