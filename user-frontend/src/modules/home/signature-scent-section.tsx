"use client";

import Link from "next/link";
import { useLocaleText } from "@/components/shared/locale-text";
import { ScrollReveal } from "@/components/ui/scroll-reveal";

type AromaFamily = {
  slug: string;
  labelEn: string;
  labelKm: string;
  iconPath: string;
};

const aromaFamilies: AromaFamily[] = [
  {
    slug: "woody",
    labelEn: "Woody",
    labelKm: "ក្លិនឈើ",
    iconPath: "M12 3v18M8 7c2 2 6 2 8 0M7 12c3 3 7 3 10 0",
  },
  {
    slug: "sweet",
    labelEn: "Sweet",
    labelKm: "ក្លិនផ្អែម",
    iconPath: "M12 4c2 3 6 5 6 9a6 6 0 1 1-12 0c0-4 4-6 6-9z",
  },
  {
    slug: "smoky",
    labelEn: "Smoky",
    labelKm: "ក្លិនផ្សែង",
    iconPath:
      "M8 20c0-4 2-5 2-8s-2-3-2-6M14 20c0-3 2-4 2-7s-2-3-2-5M18 20c0-2 1-3 1-5",
  },
  {
    slug: "earthy",
    labelEn: "Earthy",
    labelKm: "ក្លិនធម្មជាតិ",
    iconPath: "M4 16c4-6 12-6 16 0M6 19h12M9 10c1-2 5-2 6 0",
  },
  {
    slug: "floral",
    labelEn: "Floral",
    labelKm: "ក្លិនផ្កា",
    iconPath:
      "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm0 0v8M8 10c-3-1-4-4-3-6 3 0 5 2 5 5M16 10c3-1 4-4 3-6-3 0-5 2-5 5",
  },
  {
    slug: "deep",
    labelEn: "Deep",
    labelKm: "ក្លិនជ្រៅ",
    iconPath: "M12 3v6M8 9c0 4-3 5-3 9h14c0-4-3-5-3-9M7 21h10",
  },
];

export function SignatureScentSection() {
  const t = useLocaleText();

  return (
    <ScrollReveal>
      <section className="border-t border-gold/15 bg-lux-surface-alt py-20 transition-colors duration-300 lg:py-24">
        <div className="container-lux">
          <div className="text-center">
            <p className="label-caps uppercase tracking-[0.16em] text-lux-gold-text/85">
              {t("Curated for you", "សម្រិតសម្រាំងសម្រាប់អ្នក")}
            </p>
            <h2 className="section-title text-gradient-gold mt-3">
              {t("Find Your Signature Scent", "ស្វែងរកក្លិនទឹកអប់ប្រចាំខ្លួនអ្នក")}
            </h2>
            <div className="gold-divider" />
            <p className="section-sub mx-auto max-w-2xl text-lux-muted">
              {t(
                "Explore olfactory families from soft sweetness to deep resin.",
                "ស្វែងយល់ពីគ្រួសារក្លិនទឹកអប់ ចាប់ពីក្លិនផ្អែមស្រទន់ រហូតដល់ក្លិនជ្រៅប្រណិត។"
              )}
            </p>
          </div>

          <div className="mt-12 grid grid-cols-3 gap-5 md:grid-cols-6">
            {aromaFamilies.map((family) => (
              <Link
                key={family.slug}
                href={`/products?category=perfume&aroma=${family.slug}`}
                className="group flex flex-col items-center gap-4 rounded-xl border border-gold/30 bg-lux-card p-6 shadow-xs transition-all duration-300 hover:-translate-y-1.5 hover:border-gold hover:shadow-md dark:border-gold/25 dark:bg-white/[0.03] dark:shadow-none"
              >
                <span className="flex h-14 w-14 items-center justify-center rounded-full border border-gold/45 bg-gold/10 text-lux-gold-text transition-all duration-300 group-hover:bg-gold group-hover:text-white dark:border-gold/50 dark:text-gold dark:group-hover:text-noir">
                  <svg
                    className="h-7 w-7"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d={family.iconPath}
                    />
                  </svg>
                </span>
                <span className="text-center text-base font-semibold text-lux-ink transition group-hover:text-[#8A6118] dark:group-hover:text-gold">
                  {t(family.labelEn, family.labelKm)}
                </span>
              </Link>
            ))}
          </div>

          <div className="mt-14 grid gap-5 md:grid-cols-3">
            <div className="rounded-xl border border-gold/30 bg-white p-8 text-center shadow-xs dark:border-gold/25 dark:bg-gradient-to-b dark:from-gold/10 dark:to-transparent dark:shadow-none">
              <p className="label-caps uppercase tracking-[0.14em] text-lux-gold-text dark:text-gold">
                {t("Shipping", "ការដឹកជញ្ជូន")}
              </p>
              <p className="mt-3 font-serif text-2xl text-lux-ink">
                {t("Complimentary Worldwide Shipping", "ដឹកជញ្ជូនឥតគិតថ្លៃទូទាំងពិភពលោក")}
              </p>
              <p className="mt-3 text-base text-lux-muted">
                {t(
                  "Free delivery for orders over $100.",
                  "ដឹកជញ្ជូនឥតគិតថ្លៃសម្រាប់ការបញ្ជាទិញលើសពី $100។"
                )}
              </p>
            </div>

            <div className="rounded-xl border border-gold/30 bg-white p-8 text-center shadow-xs dark:border-gold/25 dark:bg-gradient-to-b dark:from-gold/10 dark:to-transparent dark:shadow-none">
              <p className="label-caps uppercase tracking-[0.14em] text-lux-gold-text dark:text-gold">
                {t("Gifting", "កាដូប្រណិត")}
              </p>
              <p className="mt-3 font-serif text-2xl text-lux-ink">
                {t("Discover Our Gift Collection", "ស្វែងរកឈុតកាដូប្រណិតរបស់យើង")}
              </p>
              <p className="mt-3 text-base text-lux-muted">
                {t(
                  "Luxury Velora perfume & beauty gift sets.",
                  "ឈុតកាដូទឹកអប់ និងគ្រឿងសម្អាងប្រណិត វេឡូរ៉ា។"
                )}
              </p>
            </div>

            <div className="rounded-xl border border-gold/30 bg-white p-8 text-center shadow-xs dark:border-gold/25 dark:bg-gradient-to-b dark:from-gold/10 dark:to-transparent dark:shadow-none">
              <p className="label-caps uppercase tracking-[0.14em] text-lux-gold-text dark:text-gold">
                {t("Partners", "ដៃគូពាណិជ្ជកម្ម")}
              </p>
              <p className="mt-3 font-serif text-2xl text-lux-ink">
                {t("Wholesale Available", "មានសេវាបោះដុំទូទាំងប្រទេស")}
              </p>
              <p className="mt-3 text-base text-lux-muted">
                {t(
                  "Premium pricing for retailers.",
                  "តម្លៃពិសេសសម្រាប់ដៃគូ និងអ្នកលក់បន្ត។"
                )}
              </p>
            </div>
          </div>
        </div>
      </section>
    </ScrollReveal>
  );
}
