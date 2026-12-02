import { TomePage, tomeMetadata } from "../_compendium/tome-page";

export const generateMetadata = tomeMetadata("herbarium");

export default function Page() {
  return <TomePage id="herbarium" />;
}
