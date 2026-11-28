// Playmn's dropdown, used everywhere instead of the browser's <select>.
// Field mode: a styled button showing the current choice with a chevron.
// Overlay mode: an invisible button covering its (position: relative) parent, for designs that draw their own trigger.
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";

export type Option = { value: string; label: string; hint?: string };
type Props = {
  value: string;
  options: (Option | string)[];
  onChange: (value: string) => void;
  style?: CSSProperties;
  disabled?: boolean;
  overlay?: boolean;
  placeholder?: string;
  "aria-label"?: string;
};

const norm = (o: Option | string): Option => (typeof o === "string" ? { value: o, label: o } : o);

export function Select({ value, options, onChange, style, disabled, overlay, placeholder, ...rest }: Props) {
  const opts = options.map(norm);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [up, setUp] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const id = useId();
  const current = opts.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  // Open upward when there isn't room below.
  useLayoutEffect(() => {
    if (!open || !box.current) return;
    const r = box.current.getBoundingClientRect();
    setUp(window.innerHeight - r.bottom < Math.min(280, opts.length * 40 + 16) && r.top > window.innerHeight - r.bottom);
    list.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, active, opts.length]);

  const openList = () => { if (disabled) return; setActive(Math.max(0, opts.findIndex((o) => o.value === value))); setOpen(true); };
  const pick = (o: Option) => { onChange(o.value); setOpen(false); };
  const onKey = (e: KeyboardEvent) => {
    if (disabled) return;
    if (!open && ["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) { e.preventDefault(); openList(); return; }
    if (!open) return;
    if (e.key === "Escape" || e.key === "Tab") { setOpen(false); return; }
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(opts.length - 1, a + 1)); }
    if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    if (e.key === "Home") { e.preventDefault(); setActive(0); }
    if (e.key === "End") { e.preventDefault(); setActive(opts.length - 1); }
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (opts[active]) pick(opts[active]); }
  };

  const trigger: CSSProperties = overlay
    ? {position: "absolute", inset: "0", width: "100%", height: "100%", opacity: "0", cursor: "pointer", border: "0", padding: "0", background: "transparent"}
    : {display: "flex", alignItems: "center", gap: "8px", width: "100%", boxSizing: "border-box", textAlign: "left", cursor: disabled ? "default" : "pointer", opacity: disabled ? 0.6 : 1, fontFamily: "inherit", ...style};
  return (
    <span ref={box} className="pm-select" style={overlay ? {position: "absolute", inset: "0"} : {position: "relative", display: style?.width ? "inline-flex" : "flex", width: style?.width, maxWidth: style?.maxWidth, flex: style?.flex, minWidth: style?.minWidth}}>
      <button type="button" role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls={id} aria-label={rest["aria-label"]} disabled={disabled}
        onClick={() => (open ? setOpen(false) : openList())} onKeyDown={onKey} style={overlay ? trigger : {...trigger, width: "100%"}}>
        {!overlay && <>
          <span style={{flex: "1", minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: current ? undefined : "#8E8E96"}}>{current?.label ?? placeholder ?? "Choose…"}</span>
          <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" style={{flex: "none", color: "#8E8E96", transition: "transform .15s", transform: open ? "rotate(180deg)" : "none"}}><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </>}
      </button>
      {open && (
        <ul ref={list} id={id} role="listbox" aria-label={rest["aria-label"]} className="pm-select-list"
          style={{position: "absolute", left: "0", minWidth: "100%", ...(up ? {bottom: "calc(100% + 6px)"} : {top: "calc(100% + 6px)"}), zIndex: 60, margin: "0", padding: "6px", listStyle: "none", maxHeight: "280px", overflowY: "auto", boxSizing: "border-box", borderRadius: "12px", background: "#19191C", boxShadow: "0 0 0 1px #2A2A2F, 0 16px 40px rgba(0,0,0,.55)"}}>
          {opts.map((o, i) => {
            const sel = o.value === value;
            return (
              <li key={o.value} data-i={i} role="option" aria-selected={sel} onMouseEnter={() => setActive(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(o)}
                style={{display: "flex", alignItems: "center", gap: "10px", padding: "9px 10px", borderRadius: "8px", fontSize: "14px", cursor: "pointer", whiteSpace: "nowrap", color: "#EDEDEF", background: i === active ? "#26262B" : "transparent"}}>
                <span style={{flex: "1"}}>{o.label}{o.hint && <span style={{marginLeft: "8px", fontSize: "12px", color: "#8E8E96"}}>{o.hint}</span>}</span>
                <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" style={{flex: "none", color: "#4F5BEA", visibility: sel ? "visible" : "hidden"}}><path d="M5 12.5 10 17.5 19 7" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </li>
            );
          })}
        </ul>
      )}
    </span>
  );
}
