"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useLocaleText } from "@/components/shared/locale-text";

type PromoSlide = {
  type: "image" | "video";
  src: string;
  altEn: string;
  altKm: string;
  poster?: string;
};

const slides: PromoSlide[] = [
  {
    type: "image",
    src: "/storage/images/banners/beauty-promo-square.jpg",
    altEn: "Velora Store beauty collection showcase",
    altKm: "បណ្តុំផលិតផលសម្រស់របស់ Velora Store",
  },
  {
    type: "image",
    src: "/storage/images/products/beauty/velora-vitamin-c-radiance-serum.jpg",
    altEn: "Velora Vitamin C Radiance Serum",
    altKm: "សេរ៉ូមវីតាមីន C ជួយឲ្យស្បែកភ្លឺថ្លា",
  },
  {
    type: "image",
    src: "/storage/images/products/beauty/velora-luminous-silk-cushion-spf45.jpg",
    altEn: "Velora Luminous Silk Cushion SPF45",
    altKm: "ម្សៅគូសិនការពារកម្តៅថ្ងៃ SPF45",
  },
  {
    type: "image",
    src: "/storage/images/products/beauty/velora-lumiere-eau-de-parfum.jpg",
    altEn: "Velora Lumiere Eau de Parfum",
    altKm: "ទឹកអប់ប្រណិត Velora Lumiere",
  },
];

export function PromoBanner() {
  const t = useLocaleText();
  const [index, setIndex] = useState(0);
  const active = slides[index];

  useEffect(() => {
    if (active.type === "video") return;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % slides.length);
    }, 3500);
    return () => window.clearInterval(timer);
  }, [active.type, index]);

  return (
    <section className="bg-[#168DB5] text-white">
      <div className="mx-auto grid w-full max-w-7xl items-center gap-8 px-4 py-12 sm:px-6 lg:grid-cols-2 lg:gap-12 lg:py-16">
        <div className="relative aspect-square overflow-hidden rounded-[1.75rem] bg-zinc-900 sm:aspect-[4/3] lg:aspect-square">
          {active.type === "video" ? (
            <video
              key={active.src}
              className="h-full w-full object-cover"
              src={active.src}
              poster={active.poster}
              aria-label={t(active.altEn, active.altKm)}
              muted
              loop
              playsInline
              autoPlay
            />
          ) : (
            <Image
              key={active.src}
              src={active.src}
              alt={t(active.altEn, active.altKm)}
              fill
              unoptimized
              className="object-cover transition duration-500"
              sizes="(max-width: 1024px) 100vw, 50vw"
              priority={false}
            />
          )}

          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent" />

          <div className="absolute bottom-4 left-4 flex items-center gap-1.5">
            {slides.map((slide, slideIndex) => (
              <button
                key={`${slide.src}-${slideIndex}`}
                type="button"
                aria-label={t(`Show slide ${slideIndex + 1}`, `បង្ហាញស្លាយទី ${slideIndex + 1}`)}
                onClick={() => setIndex(slideIndex)}
                className={`h-1.5 rounded-full transition ${
                  slideIndex === index ? "w-6 bg-white" : "w-1.5 bg-white/40"
                }`}
              />
            ))}
          </div>
        </div>

        <div className="max-w-xl lg:pl-4">
          <h2 className="text-4xl font-semibold tracking-tight sm:text-5xl lg:text-6xl">
            <span className="block">Velora Store –</span>
            <span className="block">{t("expensive", "តម្លៃថ្លៃ")}</span>
            <span className="block">{t("was", "គឺជារឿង")}</span>
            <span className="mt-1 block bg-gradient-to-r from-cyan-300 to-pink-400 bg-clip-text text-transparent">
              {t("yesterday!", "ពីម្សិលមិញ!")}
            </span>
          </h2>
          <p className="mt-6 max-w-md text-sm leading-relaxed text-zinc-400 sm:text-base">
            {t(
              "Velora Store stands for clear selection, strong quality and a shopping experience without detours.",
              "Velora Store ផ្តល់ជូនជម្រើសច្បាស់លាស់ គុណភាពល្អ និងបទពិសោធន៍ទិញទំនិញងាយស្រួល។"
            )}
          </p>
          <Link
            href="/products"
            className="mt-8 inline-flex items-center gap-2 text-sm font-medium text-white transition hover:text-zinc-300"
          >
            {t("Visit the shop", "ចូលមើលហាង")}
            <span aria-hidden>→</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
