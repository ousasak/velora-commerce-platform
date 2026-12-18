"use client";

import { useLocaleText } from "@/components/shared/locale-text";
import { ScrollReveal } from "@/components/ui/scroll-reveal";

type TestimonialItem = {
  quoteEn: string;
  quoteKm: string;
  author: string;
  metaEn: string;
  metaKm: string;
};

const testimonials: TestimonialItem[] = [
  {
    quoteEn:
      "Exceptional depth and longevity. The gold packaging feels truly luxurious.",
    quoteKm:
      "ក្លិនក្រអូបជ្រៅ និងជាប់បានយូរពិសេសណាស់។ ការវេចខ្ចប់ពណ៌មាសមើលទៅប្រណិតខ្លាំង។",
    author: "Amira K.",
    metaEn: "United Arab Emirates · Velora Lumiere Eau de Parfum",
    metaKm: "អេមីរ៉ាតអារ៉ាប់រួម · ទឹកអប់ប្រណិត Velora Lumiere",
  },
  {
    quoteEn:
      "Best perfume house I have tried in years. Clean, rich, and unforgettable scent trail.",
    quoteKm:
      "ជាទឹកអប់ដែលល្អបំផុតដែលខ្ញុំធ្លាប់ប្រើក្នុងរយៈពេលប៉ុន្មានឆ្នាំនេះ។ ក្លិនស្អាត ដិត និងក្រអូបមិនអាចបំភ្លេចបាន។",
    author: "James R.",
    metaEn: "United Kingdom · Velora Signature Reserve",
    metaKm: "ចក្រភពអង់គ្លេស · ទឹកអប់ Velora Signature Reserve",
  },
  {
    quoteEn:
      "Perfect gift. Every detail — scent, box, service — felt truly premium.",
    quoteKm:
      "ជាកាដូដ៏ល្អឥតខ្ចោះ។ គ្រប់ចំណុចទាំងក្លិន ប្រអប់ និងសេវាកម្មសុទ្ធតែមានគុណភាពខ្ពស់។",
    author: "Srey N.",
    metaEn: "Cambodia · Velora Discovery Perfume Coffret",
    metaKm: "កម្ពុជា · ឈុតកាដូទឹកអប់ Velora Discovery",
  },
];

export function TestimonialsSection() {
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
              {t(
                "Loved by Perfume Enthusiasts",
                "ទទួលបានការគាំទ្រពីអ្នកស្រឡាញ់ទឹកអប់"
              )}
            </h2>
            <div className="gold-divider" />
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {testimonials.map((item) => (
              <article
                key={item.author}
                className="flex flex-col rounded-xl border border-gold/30 bg-white p-7 shadow-xs transition-all duration-300 hover:-translate-y-1.5 hover:border-gold hover:shadow-md dark:border-gold/25 dark:bg-white/[0.03] dark:shadow-none"
              >
                <p
                  className="font-serif text-5xl leading-none text-gradient-gold"
                  aria-hidden="true"
                >
                  “
                </p>
                <div className="stars mt-3" aria-label="5 out of 5 stars">
                  ★★★★★
                </div>
                <p className="mt-4 text-base leading-relaxed text-lux-muted">
                  {t(item.quoteEn, item.quoteKm)}
                </p>
                <div className="mt-auto pt-6">
                  <div className="border-t border-gold/20 pt-5">
                    <p className="text-base font-semibold text-lux-ink">
                      {item.author}
                    </p>
                    <p className="mt-1 text-sm text-lux-subtle">
                      {t(item.metaEn, item.metaKm)}
                    </p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </ScrollReveal>
  );
}
