import { notFound } from "next/navigation";
import { PublicPage } from "@/components/site/page";
import { metadata, sections, type Section } from "@/i18n/site";

type Params = { params: Promise<{ section: Section }> };
export const dynamicParams = false;
export function generateStaticParams() { return sections.map((section) => ({ section })); }
export async function generateMetadata({ params }: Params) { return metadata("vi", (await params).section); }
export default async function Page({ params }: Params) {
  const { section } = await params;
  if (!sections.includes(section)) notFound();
  return <PublicPage locale="vi" section={section} />;
}
