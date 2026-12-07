// A panel that opens and closes. Closed unless it was left open before (or says otherwise): the
// chart owns the screen and everything else is one tap away.

import { useState, type ReactNode } from "react";

interface Props {
  /** Key of the remembered open/closed state. */
  id: string;
  title: string;
  /** Short reading shown on the closed line, at the right. */
  hint?: ReactNode;
  /** Open until it is closed by hand. */
  defaultOpen?: boolean;
  children: ReactNode;
}

const KEY = "foxy.chart.fold.";

export function Fold({ id, title, hint, defaultOpen = false, children }: Props) {
  const [open, setOpen] = useState(() => (localStorage.getItem(KEY + id) ?? (defaultOpen ? "1" : "0")) === "1");
  return (
    <details
      className="chart-fold"
      open={open}
      onToggle={(e) => {
        const now = e.currentTarget.open;
        localStorage.setItem(KEY + id, now ? "1" : "0");
        setOpen(now);
      }}
    >
      <summary>
        <span className="chart-fold-title">{title}</span>
        {hint !== undefined && <span className="chart-fold-hint num">{hint}</span>}
      </summary>
      {/* Not rendered while closed: a closed panel costs nothing on every tick. */}
      {open && <div className="chart-fold-body">{children}</div>}
    </details>
  );
}
