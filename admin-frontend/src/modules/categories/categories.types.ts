export type AdminCategory = {
  id: number;
  parent_id: number | null;
  parent?: {
    id: number;
    name: string;
    slug: string;
  } | null;
  name: string;
  slug: string;
  description: string | null;
  image: string | null;
  is_active: boolean;
  sort_order: number;
  meta_title: string | null;
  meta_description: string | null;
  products_count?: number;
  children_count?: number;
  created_at?: string | null;
  updated_at?: string | null;
};

export type CategoriesListData = {
  items: AdminCategory[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
};
