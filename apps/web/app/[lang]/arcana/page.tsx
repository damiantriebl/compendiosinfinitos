import { TomePage, tomeMetadata } from "../_compendium/tome-page";

export const generateMetadata = tomeMetadata("arcana");

export default function Page() {
  return <TomePage id="arcana" />;
}
