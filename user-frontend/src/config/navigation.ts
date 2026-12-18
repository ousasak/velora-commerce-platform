export type NavItem = {
  labelEn: string;
  labelKm: string;
  href: string;
  matchPath?: string;
};

export const STORE_NAV_ITEMS: NavItem[] = [
  { labelEn: "Home", labelKm: "ទំព័រដើម", href: "/", matchPath: "/" },
  { labelEn: "Shop", labelKm: "ហាងទំនិញ", href: "/products", matchPath: "/products" },
  { labelEn: "Perfume", labelKm: "ទឹកអប់", href: "/products?category=perfume" },
  { labelEn: "Skincare", labelKm: "ថែរក្សាស្បែក", href: "/products?category=skincare" },
  { labelEn: "Cosmetics", labelKm: "គ្រឿងសម្អាង", href: "/products?category=cosmetics" },
  { labelEn: "Categories", labelKm: "ប្រភេទទំនិញ", href: "/categories", matchPath: "/categories" },
  { labelEn: "New Arrivals", labelKm: "មកដល់ថ្មី", href: "/products?sort=latest" },
  { labelEn: "Offers", labelKm: "បញ្ចុះតម្លៃ", href: "/products?sort=offers" },
  { labelEn: "Blog", labelKm: "អត្ថបទ", href: "/blog", matchPath: "/blog" },
  { labelEn: "Contact", labelKm: "ទំនាក់ទំនង", href: "/contact", matchPath: "/contact" },
];
