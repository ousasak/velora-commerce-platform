import type { Metadata } from "next";
import { BrandsView } from "@/modules/brands/brands-view";

export const metadata: Metadata = {
  title: "Brands",
};

export default function Page() {
  return <BrandsView />;
}
