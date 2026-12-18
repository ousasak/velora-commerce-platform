import type { Metadata } from "next";
import { ReviewsManager } from "@/modules/reviews/reviews-manager";

export const metadata: Metadata = {
  title: "Reviews",
};

export default function Page() {
  return <ReviewsManager />;
}
