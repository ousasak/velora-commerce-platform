"use client";

import { useState, type FormEvent } from "react";
import { useLocaleText } from "@/components/shared/locale-text";
import { ScrollReveal } from "@/components/ui/scroll-reveal";

export function CommunityNewsletterSection() {
  const t = useLocaleText();
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email.trim()) return;
    setSubmitted(true);
    setEmail("");
  }

  return (
    <ScrollReveal>
      <section className="border-t border-gold/15 bg-gradient-noir py-20 transition-colors duration-300">
        <div className="container-lux max-w-3xl text-center">
          <p className="label-caps uppercase tracking-[0.16em] text-lux-gold-text/85">
            {t("Private Access", "សិទ្ធិពិសេសសម្រាប់សមាជិក")}
          </p>
          <h2 className="section-title mt-4 text-gradient-gold">
            {t(
              "Join the Velora Perfume Community",
              "ចូលរួមសហគមន៍ ទឹកអប់វេឡូរ៉ា"
            )}
          </h2>
          <p className="mt-5 text-base leading-relaxed text-lux-muted">
            {t(
              "Receive new collection announcements, exclusive offers and stories from the world of fragrance.",
              "ទទួលបានដំណឹងអំពីបណ្តុំផលិតផលថ្មី ការបញ្ចុះតម្លៃពិសេស និងរឿងរ៉ាវពីពិភពទឹកអប់ប្រណិត។"
            )}
          </p>

          <form
            onSubmit={handleSubmit}
            className="mx-auto mt-9 flex max-w-xl flex-col gap-4 sm:flex-row"
          >
            <label className="sr-only" htmlFor="community-newsletter-email">
              {t("Your email address", "អាសយដ្ឋានអ៊ីមែលរបស់អ្នក")}
            </label>
            <input
              id="community-newsletter-email"
              type="email"
              required
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (submitted) setSubmitted(false);
              }}
              placeholder={t("Your email address", "អាសយដ្ឋានអ៊ីមែលរបស់អ្នក")}
              className="input-lux flex-1 placeholder:text-lux-subtle focus:border-gold"
            />
            <button
              className="btn-gold px-7 py-3 text-xs sm:text-sm dark:!text-noir"
              type="submit"
            >
              {t("Subscribe", "ចុះឈ្មោះ")}
            </button>
          </form>

          {submitted ? (
            <p className="mt-4 text-sm font-medium text-lux-gold-text">
              {t(
                "Thank you for subscribing! Check your inbox for your welcome offer.",
                "សូមអរគុណសម្រាប់ការចុះឈ្មោះ! យើងនឹងផ្ញើការផ្តល់ជូនពិសេសជូនអ្នក។"
              )}
            </p>
          ) : (
            <p className="mt-4 text-sm font-medium text-lux-gold-text dark:text-gold">
              {t(
                "Get 10% off your first purchase.",
                "ទទួលបានការបញ្ចុះតម្លៃ 10% សម្រាប់ការទិញដំបូងរបស់អ្នក។"
              )}
            </p>
          )}
        </div>
      </section>
    </ScrollReveal>
  );
}
