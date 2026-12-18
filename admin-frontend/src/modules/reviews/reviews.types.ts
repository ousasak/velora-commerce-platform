export type AdminReview = {
  id: number;
  product_id: number;
  product: { id: number; name: string; slug: string } | null;
  user_id: number;
  author_name: string;
  author_email?: string | null;
  order_id?: number | null;
  order_item_id?: number | null;
  rating: number;
  title: string | null;
  body: string | null;
  skin_type: string | null;
  shade: string | null;
  status: "pending" | "approved" | "rejected" | string;
  is_approved: boolean;
  is_verified_purchase: boolean;
  rejection_reason?: string | null;
  moderated_at?: string | null;
  moderator?: { id: number; name: string } | null;
  created_at: string | null;
  updated_at: string | null;
};

export type ReviewsListData = {
  items: AdminReview[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
};
