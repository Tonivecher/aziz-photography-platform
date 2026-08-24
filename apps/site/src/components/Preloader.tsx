import { useEffect, useRef, useState } from "react";

type Props = {
  assets: string[] | null;
  onReady: () => void;
};

export function Preloader({ assets, onReady }: Props) {
  const repeated = useRef(sessionStorage.getItem("aziz-preloaded") === "1").current;
  const reducedMotion = useRef(window.matchMedia("(prefers-reduced-motion: reduce)").matches).current;
  const isEnglish = useRef(localStorage.getItem("aziz-lang") === "en").current;
  const [assetProgress, setAssetProgress] = useState(0);
  const [displayProgress, setDisplayProgress] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const startedAt = useRef(performance.now());

  useEffect(() => {
    const interval = window.setInterval(() => {
      setDisplayProgress((current) => {
        if (current >= assetProgress) return current;
        const step = Math.max(1, Math.ceil((assetProgress - current) * 0.12));
        return Math.min(assetProgress, current + step);
      });
    }, 42);
    return () => window.clearInterval(interval);
  }, [assetProgress]);

  useEffect(() => {
    if (assets === null) return;
    let cancelled = false;
    let finishing = false;
    const targets = repeated ? assets.slice(0, 1) : assets;
    const timeouts: number[] = [];
    const cleanup = () => {
      cancelled = true;
      timeouts.forEach((timeout) => window.clearTimeout(timeout));
    };

    const finish = () => {
      if (cancelled || finishing) return;
      finishing = true;
      const minimum = reducedMotion ? 80 : repeated ? 120 : 1100;
      const delay = Math.max(0, minimum - (performance.now() - startedAt.current));
      timeouts.push(window.setTimeout(() => {
        if (cancelled) return;
        setAssetProgress(100);
        sessionStorage.setItem("aziz-preloaded", "1");
        timeouts.push(window.setTimeout(() => {
          if (cancelled) return;
          setLeaving(true);
          const exitDuration = reducedMotion ? 260 : repeated ? 760 : 1080;
          timeouts.push(window.setTimeout(onReady, exitDuration));
        }, reducedMotion ? 40 : 240));
      }, delay));
    };

    if (!targets.length) {
      finish();
      return cleanup;
    }

    let done = 0;
    const mark = () => {
      done += 1;
      if (cancelled) return;
      setAssetProgress(Math.round((done / targets.length) * 94));
      if (done === targets.length) finish();
    };

    for (const src of targets) {
      const image = new Image();
      image.onload = mark;
      image.onerror = mark;
      image.src = src;
    }

    const safety = window.setTimeout(finish, 3500);
    return () => {
      window.clearTimeout(safety);
      cleanup();
    };
  }, [assets, onReady, reducedMotion, repeated]);

  const progressText = String(displayProgress).padStart(2, "0");

  return (
    <div
      className={`preloader ${repeated ? "preloader--repeat" : ""} ${leaving ? "preloader--leaving" : ""}`}
      aria-live="polite"
      aria-label={isEnglish ? `Loading website: ${displayProgress}%` : `Загрузка сайта: ${displayProgress}%`}
    >
      <div className="preloader__grain" aria-hidden="true" />
      <header className="preloader__header" aria-hidden="true">
        <span><i /> AZIZ</span>
        <span>MOSCOW / 2026</span>
      </header>

      <div className="preloader__stage" aria-hidden="true">
        <div className="preloader__word-mask">
          <span>AZIZ</span>
        </div>
        <div className="preloader__frame">
          <img src="/media/author-thumb.webp" alt="" width="240" height="320" />
          <div className="preloader__develop" />
          <div className="preloader__focus">
            <i className="preloader__corner preloader__corner--tl" />
            <i className="preloader__corner preloader__corner--tr" />
            <i className="preloader__corner preloader__corner--bl" />
            <i className="preloader__corner preloader__corner--br" />
            <span className="preloader__focus-dot" />
          </div>
          <span className="preloader__frame-index">FRAME 001</span>
        </div>
      </div>

      <div className="preloader__footer" aria-hidden="true">
        <span>{isEnglish ? "DEVELOPING" : "ПРОЯВКА"}</span>
        <span className="preloader__number">{progressText}<small>%</small></span>
      </div>
      <div className="preloader__track" aria-hidden="true">
        <span style={{ transform: `scaleX(${displayProgress / 100})` }} />
      </div>
      <div className="preloader__flash" aria-hidden="true" />
    </div>
  );
}
