import type { Metadata } from "next";
import { LocaleText } from "@/components/shared/locale-text";
import { WishlistView } from "@/modules/wishlist/wishlist-view";

export const metadata: Metadata = {
  title: "Wishlist",
  description: "Saved products on Velora Store.",
};

export default function WishlistPage() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-semibold tracking-tight text-navy">
        <LocaleText en="Wishlist" km="បញ្ជីចំណូលចិត្ត" />
      </h1>
      <WishlistView />
    </div>
  );
}
