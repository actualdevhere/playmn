// Phones: every sidebar (server site, server admin, owner, super-admin) collapses to a slim bar with this ☰ button.
// Tapping it opens the full menu as a drawer; picking a page closes it.
import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";

export function PhoneMenu() {
  const ref = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    const nav = ref.current?.parentElement;
    if (!nav) return;
    nav.toggleAttribute("data-open", open);
    const close = (e: MouseEvent) => { if ((e.target as HTMLElement).closest("a")) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    nav.addEventListener("click", close);
    document.addEventListener("keydown", esc);
    return () => { nav.removeEventListener("click", close); document.removeEventListener("keydown", esc); };
  }, [open]);
  return (
    <button ref={ref} type="button" className="phone-menu-btn" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
        {open ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
      </svg>
    </button>
  );
}
