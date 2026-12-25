import { memo } from "react";

/** The three widening bars of the logo. They beat in turn while `beating` is set. */
export const LogoMark = memo(({ beating = false, className = "" }: { beating?: boolean; className?: string }) => (
  <svg className={`logo-mark${beating ? " logo-mark--beating" : ""} ${className}`} viewBox="0 0 55 36" aria-hidden="true">
    <path d="M0 7.45c0-.63.33-1.22.88-1.54l7.21-4.29c1.2-.71 2.73.15 2.73 1.55v29.66c0 1.4-1.53 2.26-2.73 1.55L.88 30.1A1.8 1.8 0 0 1 0 28.55z" />
    <path d="M15.33 7.62c0-.72.43-1.38 1.1-1.66l11.72-4.91a1.81 1.81 0 0 1 2.51 1.66v30.58c0 1.29-1.32 2.16-2.51 1.66l-11.72-4.92a1.8 1.8 0 0 1-1.1-1.65z" />
    <path d="M35.16 7.74c0-.78.51-1.47 1.25-1.71L52.64.76A1.8 1.8 0 0 1 55 2.48v31.04a1.8 1.8 0 0 1-2.36 1.72L36.41 29.98a1.8 1.8 0 0 1-1.25-1.72z" />
  </svg>
));

export const MovieLoading = memo(({ label, inline = false }: { label?: string; inline?: boolean }) => (
  <div className={inline ? "app-loading app-loading--inline" : "app-loading"} role="status">
    <LogoMark beating />
    {label && <p>{label}</p>}
  </div>
));
