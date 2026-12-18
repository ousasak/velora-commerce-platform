"use client";

import Link from "next/link";
import { useLocaleText } from "@/components/shared/locale-text";
import { ScrollReveal } from "@/components/ui/scroll-reveal";

type FragranceGrade = {
  code: string;
  labelEn: string;
  labelKm: string;
  descEn: string;
  descKm: string;
  href: string;
};

const fragranceGrades: FragranceGrade[] = [
  {
    code: "01",
    labelEn: "Eau Fraîche",
    labelKm: "កម្រិត Eau Fraîche",
    descEn: "Light botanical mist for daily freshness.",
    descKm: "ក្លិនស្រាលស្រស់ស្រាយ ស័ក្តិសមសម្រាប់ប្រើប្រចាំថ្ងៃ។",
    href: "/products?category=perfume",
  },
  {
    code: "02",
    labelEn: "Eau de Toilette",
    labelKm: "កម្រិត Eau de Toilette",
    descEn: "Balanced brightness with a softer trail.",
    descKm: "ក្លិនមានតុល្យភាព ភ្លឺថ្លា និងទន់ភ្លន់។",
    href: "/products?category=perfume",
  },
  {
    code: "03",
    labelEn: "Eau de Parfum",
    labelKm: "កម្រិត Eau de Parfum",
    descEn: "Richer oil content, lasting all day.",
    descKm: "សំបូរប្រេងទឹកអប់ច្រើន រក្សាក្លិនក្រអូបពេញមួយថ្ងៃ។",
    href: "/products?category=perfume",
  },
  {
    code: "04",
    labelEn: "Extrait de Parfum",
    labelKm: "កម្រិត Extrait de Parfum",
    descEn: "Dense luxury sweetness for evenings.",
    descKm: "កម្រិតក្លិនដិតប្រណិត សម្រាប់កម្មវិធីពិសេសពេលល្ងាច។",
    href: "/products?category=perfume",
  },
  {
    code: "05",
    labelEn: "Collector Reserve",
    labelKm: "កម្រិត Collector Reserve",
    descEn: "Rare artisan editions, limited release.",
    descKm: "ទឹកអប់ស៊េរីពិសេសផលិតមានកំណត់ សម្រាប់អ្នកចូលចិត្តប្រណិតភាព។",
    href: "/products?category=perfume",
  },
];

export function FragranceGradesSection() {
  const t = useLocaleText();

  return (
    <ScrollReveal>
      <section className="border-t border-gold/15 bg-lux-surface py-20 transition-colors duration-300 lg:py-24">
        <div className="container-lux">
          <div className="text-center">
            <p className="label-caps uppercase tracking-[0.16em] text-lux-gold-text/85">
              {t("Curated for you", "សម្រិតសម្រាំងសម្រាប់អ្នក")}
            </p>
            <h2 className="section-title text-gradient-gold mt-3">
              {t("Explore Perfume by Grade", "ស្វែងយល់ពីកម្រិតក្លិនទឹកអប់")}
            </h2>
            <div className="gold-divider" />
            <p className="section-sub mx-auto max-w-2xl text-lux-muted">
              {t(
                "From everyday enjoyment to rare collector reserves.",
                "ចាប់ពីក្លិនស្រស់ស្រាយប្រចាំថ្ងៃ រហូតដល់ទឹកអប់ស៊េរីកម្រិតខ្ពស់។"
              )}
            </p>
          </div>

          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
            {fragranceGrades.map((grade) => (
              <Link
                key={grade.code}
                href={grade.href}
                className="group flex flex-col rounded-xl border border-gold/30 bg-[#FAF7F1] p-6 shadow-xs transition-all duration-300 hover:-translate-y-1.5 hover:border-gold hover:bg-white hover:shadow-md dark:border-gold/25 dark:bg-white/[0.03] dark:shadow-none dark:hover:bg-white/[0.05]"
              >
                <p className="font-serif text-4xl text-gradient-gold">
                  {grade.code}
                </p>
                <p className="label-caps mt-4 uppercase tracking-[0.12em] text-lux-ink">
                  {t(grade.labelEn, grade.labelKm)}
                </p>
                <p className="mt-3 text-base leading-relaxed text-lux-muted">
                  {t(grade.descEn, grade.descKm)}
                </p>
                <span className="mt-auto inline-block pt-5 text-sm font-medium text-lux-gold-text transition group-hover:translate-x-1 dark:text-gold">
                  {t("Shop Now →", "ទិញឥឡូវនេះ →")}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </ScrollReveal>
  );
}
