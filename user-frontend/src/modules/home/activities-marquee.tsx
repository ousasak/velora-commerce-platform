"use client";

import { useLocaleText } from "@/components/shared/locale-text";
import { ScrollReveal } from "@/components/ui/scroll-reveal";
import type { PublicStoreActivity } from "@/modules/home/home.types";

type ActivitiesMarqueeProps = {
  activities: PublicStoreActivity[];
};

export function ActivitiesMarquee({ activities }: ActivitiesMarqueeProps) {
  const t = useLocaleText();

  if (activities.length === 0) {
    return null;
  }

  // Ensure enough items for a smooth infinite loop even if only a few activities exist.
  const baseItems =
    activities.length < 4
      ? [...activities, ...activities, ...activities]
      : activities;
  const trackItems = [...baseItems, ...baseItems];

  return (
    <ScrollReveal>
      <section className="overflow-hidden border-t border-gold/15 bg-lux-surface py-16 transition-colors duration-300 lg:py-20">
        <div className="container-lux">
          <div className="text-center">
            <p className="label-caps uppercase tracking-[0.16em] text-lux-gold-text/85">
              {t("Curated for you", "សម្រិតសម្រាំងសម្រាប់អ្នក")}
            </p>
            <h2 className="section-title text-gradient-gold mt-3">
              {t("Our Activities", "សកម្មភាពរបស់យើង")}
            </h2>
            <div className="gold-divider" />
            <p className="section-sub mx-auto max-w-2xl text-lux-muted">
              {t(
                "Moments from our journey — fragrance, craft, and beauty.",
                "ពេលវេលាដ៏ស្រស់ស្អាតពីដំណើរការងារ សិល្បៈទឹកអប់ និងសម្រស់របស់យើង។"
              )}
            </p>
          </div>
        </div>

        <div className="marquee-wrap mt-10">
          <div className="marquee-track">
            {trackItems.map((item, idx) => {
              const title = t(item.title_en, item.title_km);
              const card = (
                <div className="group relative overflow-hidden rounded-xl border border-gold/40 transition duration-300 hover:border-gold">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.image_url}
                    alt={title}
                    loading="lazy"
                    className="h-64 w-80 object-cover transition duration-500 group-hover:scale-105 lg:h-72 lg:w-96"
                  />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-4 pb-3.5 pt-10 opacity-0 transition duration-300 group-hover:opacity-100">
                    <p className="truncate text-sm font-semibold text-white">
                      {title}
                    </p>
                    {item.location ? (
                      <p className="mt-0.5 truncate text-xs text-gold-champagne/85">
                        {item.location}
                      </p>
                    ) : null}
                  </div>
                </div>
              );

              return (
                <div key={`${item.id}-${idx}`} className="marquee-item">
                  {item.link_url ? (
                    <a
                      href={item.link_url}
                      target={item.link_url.startsWith("http") ? "_blank" : undefined}
                      rel={item.link_url.startsWith("http") ? "noreferrer" : undefined}
                      aria-label={title}
                    >
                      {card}
                    </a>
                  ) : (
                    card
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </ScrollReveal>
  );
}
