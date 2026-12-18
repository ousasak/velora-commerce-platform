"use client";

import Image from "next/image";
import Link from "next/link";
import { useLocaleText } from "@/components/shared/locale-text";
import { ScrollReveal } from "@/components/ui/scroll-reveal";

export function OriginStorySection() {
  const t = useLocaleText();

  return (
    <ScrollReveal>
      <section className="border-t border-gold/15 bg-lux-surface py-20 transition-colors duration-300 lg:py-24">
        <div className="container-lux grid items-center gap-12 lg:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-gold/35 bg-[#FAF7F2] shadow-md dark:border-gold/40 dark:bg-[#050505] dark:shadow-lg">
            <Image
              src="/assets/logo/velora-origin-logo.png?v=4"
              alt={t(
                "Velora Perfume & Beauty — ទឹកអប់វេឡូរ៉ា",
                "ទឹកអប់វេឡូរ៉ា — Velora Perfume & Beauty"
              )}
              width={1200}
              height={900}
              unoptimized
              className="aspect-[4/3] w-full object-contain"
            />
          </div>

          <div>
            <p className="label-caps uppercase tracking-[0.16em] text-lux-gold-text/85">
              {t("Our Origin", "ប្រភព និងដំណើររបស់យើង")}
            </p>
            <h2 className="section-title mt-4 text-gradient-gold">
              {t("A Luxury Scent from Cambodia", "ក្លិនទឹកអប់ប្រណិតពីកម្ពុជា")}
            </h2>
            <div className="gold-divider !mx-0" />
            <p className="mt-5 text-base leading-relaxed text-lux-muted">
              {t(
                "Crafted for timeless elegance, our perfumes and beauty essentials are carefully selected, skin-friendly, and finished to the standards of international luxury houses.",
                "បង្កើតឡើងសម្រាប់ភាពប្រណិតគ្មានកាលកំណត់ ទឹកអប់ និងផលិតផលសម្រស់របស់ វេឡូរ៉ា ត្រូវបានសម្រិតសម្រាំងយ៉ាងផ្ចិតផ្ចង់ ប្រកបដោយសុវត្ថិភាព និងស្តង់ដារប្រណិតលំដាប់អន្តរជាតិ។"
              )}
            </p>
            <Link href="/blog" className="btn-outline mt-7">
              {t("Discover Our Story", "ស្វែងយល់ពីរឿងរ៉ាវរបស់យើង")}
            </Link>
          </div>
        </div>
      </section>
    </ScrollReveal>
  );
}
