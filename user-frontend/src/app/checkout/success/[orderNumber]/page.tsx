import type { Metadata } from "next";
import { CheckoutSuccessView } from "@/modules/checkout/checkout-success-view";

export const metadata: Metadata = {
  title: "Order Confirmed",
  description: "Your Velora Store order confirmation and summary.",
};

type CheckoutSuccessPageProps = {
  params: Promise<{ orderNumber: string }>;
  searchParams: Promise<{ token?: string }>;
};

export default async function CheckoutSuccessPage({
  params,
  searchParams,
}: CheckoutSuccessPageProps) {
  const { orderNumber } = await params;
  const { token } = await searchParams;

  return <CheckoutSuccessView orderNumber={orderNumber} guestToken={token} />;
}
