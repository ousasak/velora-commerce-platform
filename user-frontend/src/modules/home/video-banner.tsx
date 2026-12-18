"use client";

import Link from "next/link";
import { useLocaleText } from "@/components/shared/locale-text";
import { ScrollReveal } from "@/components/ui/scroll-reveal";

type VideoBannerProps = {
  src?: string;
  poster?: string;
};

export function VideoBanner({
  src = "/assets/videos/perfume-banner.mp4",
  poster = "/assets/videos/perfume-banner-poster.jpg",
}: VideoBannerProps) {
  const t = useLocaleText();

  return (
    <ScrollReveal>
      <section className="bg-lux-surface py-14 transition-colors duration-300 lg:py-20">
        <div className="container-lux">
          <div className="relative overflow-hidden rounded-2xl border border-gold/30 bg-black shadow-xl">
            <div className="relative aspect-[16/10] w-full sm:aspect-[16/9]">
              <video
                className="h-full w-full object-cover"
                src={src}
                poster={poster}
                aria-label={t(
                  "Velora Store perfume showcase video",
                  "វីដេអូផ្សព្វផ្សាយទឹកអប់របស់ Velora Store"
                )}
                muted
                loop
                playsInline
                autoPlay
              />

              <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/90 via-black/55 to-transparent"
                aria-hidden="true"
              />

              <div className="absolute inset-0 flex items-center p-6 sm:p-10 lg:p-16">
                <div className="max-w-lg">
                  <p className="label-caps uppercase tracking-[0.18em] text-gold-champagne/85">
                    {t("The Art of Fragrance", "សិល្បៈនៃក្លិនទឹកអប់")}
                  </p>
                  <h2 className="mt-3 font-serif text-2xl font-semibold leading-tight text-gold-champagne sm:text-4xl lg:text-5xl">
                    {t(
                      "Every Spray Tells a Story",
                      "រាល់ការបាញ់បង្ហាញពីភាពប្រណិត"
                    )}
                  </h2>
                  <div className="gold-divider !mx-0 !mt-4" />
                  <p className="mt-4 hidden max-w-md text-sm leading-relaxed text-white/75 sm:block lg:text-base">
                    {t(
                      "Crafted with fine aromatic notes that linger gracefully from morning light to evening allure.",
                      "សម្រិតសម្រាំងពីក្លិនក្រអូបប្រណិតដែលជាប់ក្លិនទន់ភ្លន់ តាំងពីព្រឹកព្រលឹមរហូតដល់រាត្រី។"
                    )}
                  </p>
                  <Link
                    href="/products?category=perfume"
                    className="btn-outline mt-5 !bg-noir/40 !text-gold-champagne backdrop-blur-xs hover:!bg-gold hover:!text-noir sm:mt-7"
                  >
                    {t("Explore Perfume →", "ស្វែងរកទឹកអប់ →")}
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </ScrollReveal>
  );
}
