import type { Metadata } from "next";
import { CouponsManager } from "@/modules/coupons/coupons-manager";

export const metadata: Metadata = {
  title: "Coupons",
};

export default function Page() {
  return <CouponsManager />;
}
