export type BlogPostSummary = {
  id: string;
  title: string;
  slug: string;
  excerpt?: string;
  coverImage: string;
  authorName: string;
  category?: string;
  publishedAt?: string;
};

export type BlogPostDetail = BlogPostSummary & {
  body: string;
  metaTitle?: string;
  metaDescription?: string;
};
