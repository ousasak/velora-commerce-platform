import type { Metadata } from "next";
import { Suspense } from "react";
import { ProductsManager } from "@/modules/products/products-manager";

export const metadata: Metadata = {
  title: "Products",
};

export default function Page() {
  return (
    <Suspense>
      <ProductsManager />
    </Suspense>
  );
}
