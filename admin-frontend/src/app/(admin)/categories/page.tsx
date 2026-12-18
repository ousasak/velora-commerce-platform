import type { Metadata } from "next";
import { CategoriesManager } from "@/modules/categories/categories-manager";

export const metadata: Metadata = {
  title: "Categories",
};

export default function Page() {
  return <CategoriesManager />;
}
