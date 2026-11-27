import { TomePage, tomeMetadata } from "../_compendium/tome-page";

export const generateMetadata = tomeMetadata("forge");

export default function Page() {
  return <TomePage id="forge" />;
}
