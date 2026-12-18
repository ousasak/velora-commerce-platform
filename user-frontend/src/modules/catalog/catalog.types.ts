export type ProductVariant = {
  id: string;
  sku: string;
  name: string;
  price: number;
  compareAtPrice?: number;
  stockQuantity: number;
  lowStockThreshold?: number;
  attributeData?: Record<string, string> | null;
  isActive: boolean;
};

export type CatalogProduct = {
  id: string;
  slug: string;
  sku?: string;
  name: string;
  brand: string | null;
  price: number;
  compareAtPrice?: number;
  image: string;
  images: string[];
  stockLeft?: number;
  lowStockThreshold?: number;
  rating?: number;
  category: string;
  featured?: boolean;
  shortDescription?: string;
  description?: string;
  variants?: ProductVariant[];
};

export type CatalogCategory = {
  id: string;
  name: string;
  slug: string;
  image: string;
  productCount: number;
};

export type CatalogBrand = {
  id: string;
  name: string;
  slug: string;
  logoUrl: string;
  productCount: number;
};

export type CatalogListResult<T> = {
  items: T[];
  error: boolean;
};

export type CatalogProductsResult = {
  items: CatalogProduct[];
  total: number;
  lastPage: number;
  page: number;
  error: boolean;
};

export type CatalogProductDetailResult =
  | { product: CatalogProduct; related: CatalogProduct[] }
  | { error: true }
  | null;
