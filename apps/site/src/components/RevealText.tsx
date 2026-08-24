import type { ReactNode } from "react";

export function RevealText({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span className={`reveal-line ${className}`}>
      <span className="reveal-line__inner">{children}</span>
    </span>
  );
}
