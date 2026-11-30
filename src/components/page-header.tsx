import type { ReactNode } from "react";

/**
 * Shared page chrome matching Supervisor Desk (sd-ref) hierarchy.
 * Use on every content route so spacing, type scale, and actions stay consistent.
 */
export function PageHeader({
  eyebrow,
  title,
  subtitle,
  actions,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="page-chrome-header">
      <div className="page-chrome-copy min-w-0 flex-1">
        {eyebrow ? <p className="eyebrow mb-2">{eyebrow}</p> : null}
        <h1 className="page-heading">{title}</h1>
        {subtitle ? <p className="page-chrome-sub">{subtitle}</p> : null}
      </div>
      {actions ? <div className="page-chrome-actions">{actions}</div> : null}
    </header>
  );
}
