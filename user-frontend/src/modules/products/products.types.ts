export type ProductReviewImage = {
  id: number;
  path: string;
  sort_order: number;
};

export type ProductReviewItem = {
  id: number;
  product_id: number;
  user_id: number;
  author_name: string;
  rating: number;
  title: string | null;
  body: string | null;
  skin_type: string | null;
  shade: string | null;
  status: "pending" | "approved" | "rejected" | string;
  is_approved: boolean;
  is_verified_purchase: boolean;
  rejection_reason?: string | null;
  images?: ProductReviewImage[];
  created_at: string | null;
  updated_at: string | null;
};

export type RatingSummary = {
  average_rating: number;
  reviews_count: number;
  distribution: Record<"5" | "4" | "3" | "2" | "1", number>;
};

export type ProductReviewsPayload = {
  items: ProductReviewItem[];
  rating_summary: RatingSummary;
  my_review: ProductReviewItem | null;
  has_eligible_purchase: boolean;
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
};
