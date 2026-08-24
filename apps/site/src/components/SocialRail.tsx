import type { Language } from "../types";
import { trackMetrikaGoal } from "../metrika";

export function SocialRail({ instagram, telegram, lang }: { instagram: string; telegram: string; lang: Language }) {
  return (
    <aside className="social-rail" aria-label={lang === "ru" ? "Социальные сети" : "Social media"}>
      <a
        href={instagram}
        target="_blank"
        rel="nofollow noopener noreferrer"
        aria-label={lang === "ru" ? "Instagram, продукт запрещённой в России организации Meta Platforms Inc." : "Instagram, a product of Meta Platforms Inc., prohibited in Russia"}
        onClick={() => trackMetrikaGoal("instagram_click")}
      >
        IG*
      </a>
      <span aria-hidden="true" />
      <a href={telegram} target="_blank" rel="noreferrer" aria-label="Telegram" onClick={() => trackMetrikaGoal("telegram_click")}>
        TG
      </a>
    </aside>
  );
}
