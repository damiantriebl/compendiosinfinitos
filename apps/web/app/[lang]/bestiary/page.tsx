import { TomePage, tomeMetadata } from "../_compendium/tome-page";

export const generateMetadata = tomeMetadata("bestiary");

export default function Page() {
  return <TomePage id="bestiary" />;
}
