import type { Metadata } from "next";
import { CheckoutView } from "@/modules/checkout/checkout-view";

export const metadata: Metadata = {
  title: "Checkout",
  description: "Complete your Velora Store beauty order with delivery across Cambodia.",
};

export default function CheckoutPage() {
  return <CheckoutView />;
}
