import type { Metadata } from "next";
import { getDictionary, getLocale, pageMetadata } from "../../../dictionaries";
import { HeaderDev } from "./header-dev";

export async function generateMetadata(): Promise<Metadata> {
  const { sheetDev } = await getDictionary();
  return pageMetadata("/sheet/dev/header", { title: sheetDev.headerTitle, description: sheetDev.devDescription });
}

export default async function HeaderDevPage() {
  const [locale, { sheetDev }] = await Promise.all([getLocale(), getDictionary()]);
  return <HeaderDev locale={locale} sample={sheetDev.sample} />;
}
