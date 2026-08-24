import type { Language } from "../types";

export function InstagramDisclosure({ lang, className = "" }: { lang: Language; className?: string }) {
  return (
    <p className={["instagram-disclosure", className].filter(Boolean).join(" ")}>
      {lang === "ru"
        ? "* Instagram — продукт компании Meta Platforms Inc., признанной экстремистской организацией; её деятельность запрещена на территории Российской Федерации."
        : "* Instagram is a product of Meta Platforms Inc., recognized as an extremist organization; its activities are prohibited in the Russian Federation."}
    </p>
  );
}
