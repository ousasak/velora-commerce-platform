import { LocaleText } from "@/components/shared/locale-text";
import { ScrollReveal } from "@/components/ui/scroll-reveal";

const trustItems = [
  {
    titleEn: "Authentic Luxury Scents",
    titleKm: "ទឹកអប់ប្រណិតសុទ្ធ ១០០%",
    descriptionEn: "Verified premium origin.",
    descriptionKm: "ធានាគុណភាព និងប្រភពដើមពិតប្រាកដ។",
  },
  {
    titleEn: "Carefully Selected",
    titleKm: "សម្រិតសម្រាំងយ៉ាងផ្ចិតផ្ចង់",
    descriptionEn: "Quality-focused product selection.",
    descriptionKm: "ជ្រើសរើសផលិតផលដោយផ្តោតលើគុណភាព។",
  },
  {
    titleEn: "Secure Checkout",
    titleKm: "ការទូទាត់មានសុវត្ថិភាព",
    descriptionEn: "Safe online payment.",
    descriptionKm: "ទូទាត់អនឡាញដោយសុវត្ថិភាពតាម KHQR & ABA។",
  },
  {
    titleEn: "Worldwide Delivery",
    titleKm: "ដឹកជញ្ជូនគ្រប់ទីកន្លែង",
    descriptionEn: "International & nationwide shipping.",
    descriptionKm: "ដឹកជញ្ជូន ២៥ ខេត្ត-ក្រុង និងអន្តរជាតិ។",
  },
];

export function TrustBar() {
  return (
    <ScrollReveal>
      <section className="border-y border-gold/30 bg-lux-surface-alt py-16 transition-colors duration-300">
        <div className="container-lux grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          {trustItems.map((item) => (
            <div key={item.titleEn} className="text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-gold/50 bg-gold/10 text-lux-gold-text transition-all duration-300 hover:scale-110 dark:text-gold">
                <svg
                  className="h-7 w-7"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
                  />
                </svg>
              </div>
              <p className="mt-4 font-serif text-xl text-lux-ink">
                <LocaleText en={item.titleEn} km={item.titleKm} />
              </p>
              <p className="mt-2 text-base text-lux-muted">
                <LocaleText en={item.descriptionEn} km={item.descriptionKm} />
              </p>
            </div>
          ))}
        </div>
      </section>
    </ScrollReveal>
  );
}
