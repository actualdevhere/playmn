// Site editor (/s/<slug>/admin/editor): the design's Editor board (exact layout, sizes and styles), working.
// Header, block grid with the design's thumbnails, canvas with the selection toolbar, and the inspector.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { api } from "../lib/api";
import { loginPath, useSession } from "../lib/session";
import { BLOCKS, defaultLayout, renderBlock, type Block, type Field } from "./blocks";
import { BLOCK_THUMBS, EDITOR_ICONS } from "./editor-design";
import type { Site } from "./ServerSite";

/** Which design thumbnail stands for which block. */
const THUMB: Record<string, string> = { hero: "Hero", modes: "Modes", events: "Gallery", stats: "Stats", features: "Features", news: "News", store: "Ranks", chat: "Discord", faq: "FAQ", discord: "Discord", staff: "Staff", text: "Text", leaderboards: "Columns" };
const BLUE = "#4F5BEA";
const iconBtn: CSSProperties = {width: "36px", height: "36px", borderRadius: "8px", border: "0", background: "transparent", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: "0"};
const toolBtn: CSSProperties = {width: "30px", height: "30px", borderRadius: "7px", border: "0", background: "transparent", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: "0"};
const label: CSSProperties = {fontSize: "12px", color: "#8E8E96"};
const box: CSSProperties = {height: "36px", padding: "0 10px", borderRadius: "8px", background: "#0A0A0B", border: "1px solid #2A2A2F", fontSize: "13px", display: "flex", alignItems: "center", color: "#EDEDEF", fontFamily: "inherit", outline: "0", width: "100%", boxSizing: "border-box"};
const seg = (on: boolean): CSSProperties => ({flex: "1", height: "28px", borderRadius: "6px", display: "flex", alignItems: "center", justifyContent: "center", gap: "4px", fontSize: "12px", background: on ? "#222226" : "transparent", color: on ? "#EDEDEF" : "#8E8E96", border: "0", cursor: "pointer", fontFamily: "inherit"});
const uid = () => Math.random().toString(36).slice(2, 10);

function Toggle({ on, onChange, name }: { on: boolean; onChange: (v: boolean) => void; name: string }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={name} onClick={() => onChange(!on)} style={{display: "inline-block", width: "40px", height: "22px", borderRadius: "11px", background: on ? BLUE : "#222226", position: "relative", flex: "none", border: "0", padding: "0", cursor: "pointer"}}><span style={{position: "absolute", top: "3px", ...(on ? {right: "3px"} : {left: "3px"}), width: "16px", height: "16px", borderRadius: "50%", background: "#FFFFFF"}} /></button>;
}
const Group = ({ title, children, extra }: { title: string; children: ReactNode; extra?: ReactNode }) => (
  <div style={{display: "flex", flexDirection: "column", gap: "8px"}}>{extra ? <div style={{display: "flex", justifyContent: "space-between", ...label}}><span>{title}</span>{extra}</div> : <div style={label}>{title}</div>}{children}</div>
);

/** Inspector controls in the design's styles. Hero gets the design's exact set; other blocks reuse the same pieces. */
function Inspector({ block, site, set }: { block: Block; site: Site; set: (props: Record<string, unknown>) => void }) {
  const p = block.props;
  const field = (f: Field) => {
    const v = p[f.key];
    switch (f.kind) {
      case "toggle": return null;
      case "number": if (f.key === "darken") {
        const n = Math.max(0, Math.min(95, Number(v ?? 60)));
        return <Group key={f.key} title="Darken" extra={<span style={{color: "#EDEDEF"}}>{`${n}%`}</span>}>
          <div style={{position: "relative", height: "4px", borderRadius: "2px", background: "#222226"}}>
            <div style={{width: `${n}%`, height: "4px", borderRadius: "2px", background: BLUE}} /><span style={{position: "absolute", top: "-6px", left: `calc(${n}% - 8px)`, width: "16px", height: "16px", borderRadius: "50%", background: "#FFF", pointerEvents: "none"}} />
            <input type="range" aria-label="Darken" min={0} max={95} value={n} onChange={(e) => set({ ...p, darken: Number(e.target.value) })} style={{position: "absolute", inset: "-8px 0", width: "100%", opacity: 0, cursor: "pointer", margin: "0"}} />
          </div></Group>;
      }
        return <Group key={f.key} title={f.label}><input className="design-input" type="number" value={Number(v ?? 0)} onChange={(e) => set({ ...p, [f.key]: Number(e.target.value) })} style={box} /></Group>;
      case "choice": return <Group key={f.key} title={f.label}><div style={{display: "flex", gap: "4px", padding: "3px", borderRadius: "8px", background: "#0A0A0B"}}>{f.choices!.map((c) => <button key={c} type="button" onClick={() => set({ ...p, [f.key]: c })} style={seg(v === c)}>{c}</button>)}</div></Group>;
      case "image": {
        const src = String(v || site.banner);
        const options = [site.banner, "/blob/7a8e310191519f54957ac5f25b177bbd.jpg", "/blob/4c3ab044d482a0e3b14c803ef4918413.jpg"].filter((x, i, a) => a.indexOf(x) === i);
        const next = () => set({ ...p, background: options[(options.indexOf(src) + 1) % options.length] });
        return <Group key={f.key} title="Background"><div style={{display: "flex", alignItems: "center", gap: "10px"}}>
          <span style={{position: "relative", width: "64px", height: "40px", borderRadius: "8px", overflow: "hidden"}}><img src={src} alt="" aria-hidden="true" style={{position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "cover", objectPosition: "center 60%"}} /></span>
          <span style={{flex: "1", fontSize: "13px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{src.includes("/api/site/") ? "your banner" : src.includes("7a8e31") ? "night.jpg" : src.includes("4c3ab0") ? "day.jpg" : "image"}</span>
          <button type="button" aria-label="Next image" title="Next image (upload a new banner in Branding)" onClick={next} style={{width: "32px", height: "32px", borderRadius: "8px", border: "0", background: "#222226", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer"}}>{EDITOR_ICONS.Upload}</button>
        </div></Group>;
      }
      case "textarea": return <Group key={f.key} title={f.label}><textarea className="design-input" rows={5} value={String(v ?? "")} maxLength={600} onChange={(e) => set({ ...p, [f.key]: e.target.value })} style={{...box, height: "auto", padding: "8px 10px", resize: "vertical", lineHeight: "1.5"}} /></Group>;
      case "pairs": {
        const list = Array.isArray(v) ? (v as Record<string, string>[]) : [];
        const [a, b] = f.pair!;
        const put = (i: number, k: string, x: string) => set({ ...p, [f.key]: list.map((y, j) => (j === i ? { ...y, [k]: x } : y)) });
        return <Group key={f.key} title={f.label}>
          {list.map((x, i) => (
            <div key={i} style={{display: "flex", flexDirection: "column", gap: "4px", padding: "8px", borderRadius: "8px", background: "#0A0A0B"}}>
              <div style={{display: "flex", gap: "4px"}}><input className="design-input" value={x[a] ?? ""} placeholder={a === "q" ? "Question" : "Title"} onChange={(e) => put(i, a, e.target.value)} style={{...box, flex: "1"}} /><button type="button" aria-label="Remove" onClick={() => set({ ...p, [f.key]: list.filter((_, j) => j !== i) })} style={{...iconBtn, width: "36px"}}>{EDITOR_ICONS.Delete}</button></div>
              <textarea className="design-input" rows={2} value={x[b] ?? ""} placeholder={b === "a" ? "Answer" : "Text"} onChange={(e) => put(i, b, e.target.value)} style={{...box, height: "auto", padding: "6px 10px", resize: "vertical"}} />
            </div>))}
          {list.length < 12 && <button type="button" onClick={() => set({ ...p, [f.key]: [...list, { [a]: "", [b]: "" }] })} style={{...box, justifyContent: "center", cursor: "pointer", color: "#8E8E96"}}>{"+ Add"}</button>}
        </Group>;
      }
      default: return <Group key={f.key} title={f.label}><input className="design-input" value={String(v ?? "")} maxLength={200} onChange={(e) => set({ ...p, [f.key]: e.target.value })} style={box} /></Group>;
    }
  };
  const meta = BLOCKS[block.type];
  const rank = (f: Field) => (f.kind === "image" ? 0 : f.key === "darken" ? 1 : f.kind === "choice" ? 3 : 2);
  const toggles = meta.fields.filter((f) => f.kind === "toggle");
  return <>
    {block.type === "hero" && <Group title="Layout"><div style={{display: "flex", gap: "6px"}}>
      {(["left", "center", "split"] as const).map((l) => { const on = (p.layout ?? "left") === l; return (
        <button key={l} type="button" aria-label={`Layout: ${l}`} aria-pressed={on} onClick={() => set({ ...p, layout: l })} style={{flex: "1", height: "52px", borderRadius: "8px", background: "#0A0A0B", boxShadow: `inset 0 0 0 ${on ? 2 : 1}px ${on ? BLUE : "#222226"}`, padding: "6px", boxSizing: "border-box", display: "flex", border: "0", cursor: "pointer", ...(l === "split" ? {gap: "4px"} : {flexDirection: "column", justifyContent: l === "center" ? "center" : "flex-end", alignItems: l === "center" ? "center" : "stretch", gap: "3px"})}}>
          {l === "split" ? <><div style={{flex: "1", display: "flex", flexDirection: "column", justifyContent: "center", gap: "3px"}}><span style={{display: "block", width: "80%", height: "5px", borderRadius: "3px", background: "#E2E8F0"}} /><span style={{display: "block", width: "50%", height: "6px", borderRadius: "3px", background: BLUE}} /></div><div style={{flex: "1", borderRadius: "4px", background: "#1E2A44"}} /></>
            : <><span style={{display: "block", width: "60%", height: "5px", borderRadius: "3px", background: "#E2E8F0"}} /><span style={{display: "block", width: "30%", height: "6px", borderRadius: "3px", background: BLUE}} /></>}
        </button>); })}
    </div></Group>}
    {[...meta.fields].sort((x, y) => rank(x) - rank(y)).map(field)}
    {toggles.length > 0 && <Group title="Buttons">{toggles.map((f) => (
      <div key={f.key} style={{display: "flex", alignItems: "center", gap: "8px", fontSize: "13px"}}><span style={{flex: "1"}}>{f.label.replace(" button", "")}</span><Toggle name={f.label} on={p[f.key] !== false && (f.key !== "discord" || p[f.key] === true)} onChange={(x) => set({ ...p, [f.key]: x })} /></div>))}</Group>}
    {meta.fields.length === 0 && <div style={{fontSize: "13px", color: "#8E8E96"}}>{"This block fills itself from your server's data."}</div>}
  </>;
}

export default function SiteEditor() {
  const { slug = "" } = useParams();
  const { user, loaded } = useSession();
  const [site, setSite] = useState<Site | null>(null);
  const [blocks, setBlocksRaw] = useState<Block[]>([]);
  const [saved, setSaved] = useState("");
  const [sel, setSel] = useState<string | null>(null);
  const [left, setLeft] = useState<"blocks" | "layers" | "pages">("blocks");
  const [q, setQ] = useState("");
  const [zoom, setZoom] = useState(0.75);
  const [phone, setPhone] = useState(false);
  const [msg, setMsg] = useState("");
  // Phones: one pane at a time (page, add blocks, edit the selected block).
  const [pane, setPane] = useState<"page" | "add" | "edit">("page");
  const past = useRef<Block[][]>([]), future = useRef<Block[][]>([]);
  useEffect(() => { api<{ site: Site }>(`/site/${slug}`).then((r) => { setSite(r.site); const b = (r.site.layout?.blocks as Block[] | undefined) ?? defaultLayout(r.site); setBlocksRaw(b); setSaved(JSON.stringify(b)); setSel(b[0]?.id ?? null); document.title = `Editor · ${r.site.name}`; }).catch(() => {}); }, [slug]);
  if (loaded && !user) return <Navigate to={loginPath(`/s/${slug}/admin/editor`)} replace />;
  if (!site || !loaded) return <div style={{minHeight: "100vh", background: "#0A0A0B"}} aria-busy="true" />;
  if (user!.name.toLowerCase() !== site.owner.toLowerCase()) return <Navigate to={`/s/${slug}`} replace />;

  const setBlocks = (next: Block[]) => { past.current = [...past.current.slice(-49), blocks]; future.current = []; setBlocksRaw(next); };
  const undo = () => { const prev = past.current.pop(); if (prev) { future.current.push(blocks); setBlocksRaw(prev); } };
  const redo = () => { const nx = future.current.pop(); if (nx) { past.current.push(blocks); setBlocksRaw(nx); } };
  const idx = blocks.findIndex((b) => b.id === sel);
  const cur = idx >= 0 ? blocks[idx] : null;
  const dirty = JSON.stringify(blocks) !== saved;
  const move = (i: number, d: number) => { const j = i + d; if (j < 0 || j >= blocks.length) return; const n = [...blocks]; [n[i], n[j]] = [n[j], n[i]]; setBlocks(n); };
  const add = (type: string) => { const b: Block = { id: `${type}-${uid()}`, type, props: BLOCKS[type].defaults(site) }; const at = idx >= 0 ? idx + 1 : blocks.length; setBlocks([...blocks.slice(0, at), b, ...blocks.slice(at)]); setSel(b.id); setPane("page"); };
  const dup = () => { if (!cur) return; const b = { ...cur, id: `${cur.type}-${uid()}`, props: JSON.parse(JSON.stringify(cur.props)) }; setBlocks([...blocks.slice(0, idx + 1), b, ...blocks.slice(idx + 1)]); setSel(b.id); };
  const del = () => { if (!cur) return; setBlocks(blocks.filter((b) => b.id !== cur.id)); setSel(blocks[idx + 1]?.id ?? blocks[idx - 1]?.id ?? null); };
  const hide = () => cur && setBlocks(blocks.map((b) => (b.id === cur.id ? { ...b, hidden: b.hidden ? undefined : phone ? "phone" : "desktop" } : b)));
  const publish = () => { setMsg(""); api<{ layout: { blocks: Block[] } }>(`/owner/layout?server=${site.id}`, { method: "PUT", body: { blocks } }).then((r) => { setSaved(JSON.stringify(r.layout.blocks)); setBlocksRaw(r.layout.blocks); setMsg("Published"); setTimeout(() => setMsg(""), 1500); }).catch((e: Error) => setMsg(e.message)); };
  const shown = Object.keys(BLOCKS).filter((t) => !q.trim() || BLOCKS[t].label.toLowerCase().includes(q.trim().toLowerCase()));
  const labelIcon = (type: string) => BLOCK_THUMBS[THUMB[type]]?.icon;

  return (
    <>
      <style>{"body{margin:0;background:#0A0A0B} a{color:#60A5FA} a:hover{color:#93C5FD} button{font-family:inherit} .ed-tabs{display:none}"
        + " @media (max-width:820px){.ed-root{padding:8px!important;gap:8px!important;height:100dvh!important}.ed-head{padding:0 6px!important;gap:6px!important}.ed-hide-phone{display:none!important}"
        + ".ed-left,.ed-right{width:auto!important;flex:1 1 auto!important;min-height:0;display:none!important}.ed-root[data-pane=add] .ed-left{display:flex!important}.ed-root[data-pane=edit] .ed-right{display:flex!important}"
        + ".ed-root:not([data-pane=page]) .ed-canvas{display:none!important}.ed-canvas{padding:44px 10px 16px!important}.ed-tabs{display:flex}}"}</style>
      <div className="ed-root" data-pane={pane} style={{width: "100vw", height: "100vh", boxSizing: "border-box", padding: "12px", background: "#0A0A0B", fontFamily: "Inter, system-ui, sans-serif", color: "#EDEDEF", display: "flex", flexDirection: "column", gap: "12px"}}>
        <header className="ed-head" style={{height: "56px", flex: "none", padding: "0 12px", borderRadius: "14px", background: "#121214", display: "flex", alignItems: "center", gap: "10px"}}>
          <Link aria-label="Exit editor" style={{display: "flex"}} to={`/s/${slug}/admin`}><span aria-hidden="true" style={iconBtn}>{EDITOR_ICONS.Exit}</span></Link>
          {site.logo ? <img className="ed-hide-phone" src={site.logo} alt={`${site.name} logo`} width="26" height="26" style={{width: "26px", height: "26px", flex: "none", objectFit: "contain"}} /> : <span className="ed-hide-phone" style={{width: "26px", height: "26px", borderRadius: "6px", background: site.accent, fontSize: "13px", fontWeight: "800", display: "flex", alignItems: "center", justifyContent: "center"}}>{site.name[0].toUpperCase()}</span>}
          <span className="ed-hide-phone" style={{height: "34px", padding: "0 12px", borderRadius: "8px", background: "#0A0A0B", fontSize: "14px", display: "flex", alignItems: "center", gap: "8px"}}>{EDITOR_ICONS.Page}{"Home"}<span style={{color: "#8E8E96"}}>{"▾"}</span></span>
          <span style={{marginLeft: "12px", display: "flex", gap: "2px", padding: "3px", borderRadius: "10px", background: "#0A0A0B"}}>
            <button type="button" aria-label="Desktop" aria-pressed={!phone} onClick={() => setPhone(false)} style={{width: "30px", height: "30px", borderRadius: "8px", border: "0", background: phone ? "transparent" : "#222226", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer"}}>{EDITOR_ICONS.Desktop}</button>
            <button type="button" aria-label="Phone" aria-pressed={phone} onClick={() => setPhone(true)} style={{width: "30px", height: "30px", borderRadius: "8px", border: "0", background: phone ? "#222226" : "transparent", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: "#EDEDEF"}}><svg width="14" height="16" viewBox="0 0 14 20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="1" y="1" width="12" height="18" rx="2.5" /><path d="M5.5 16h3" strokeLinecap="round" /></svg></button>
          </span>
          <span style={{marginLeft: "auto", display: "flex", gap: "2px"}}>
            <button type="button" aria-label="Undo" onClick={undo} disabled={!past.current.length} style={{...iconBtn, opacity: past.current.length ? 1 : 0.4}}>{EDITOR_ICONS.Undo}</button>
            <button type="button" aria-label="Redo" onClick={redo} disabled={!future.current.length} style={{...iconBtn, opacity: future.current.length ? 1 : 0.4}}>{EDITOR_ICONS.Redo}</button>
          </span>
          <button type="button" className="ed-hide-phone" title="Zoom" onClick={() => setZoom(zoom === 0.75 ? 1 : zoom === 1 ? 0.5 : 0.75)} style={{fontSize: "13px", color: "#8E8E96", padding: "0 8px", border: "0", background: "transparent", cursor: "pointer"}}>{`${zoom * 100}%`}</button>
          {msg && <span role="status" style={{fontSize: "13px", color: msg === "Published" ? "#4ADE80" : "#FF8A5B"}}>{msg}</span>}
          <a href={`/s/${slug}`} target="_blank" rel="noopener noreferrer" style={{height: "38px", padding: "0 16px", borderRadius: "4px", border: "1px solid #2A2A2F", background: "#121214", color: "#EDEDEF", fontSize: "14px", display: "inline-flex", alignItems: "center", gap: "8px", boxSizing: "border-box", textDecoration: "none"}}>{EDITOR_ICONS.Preview}<span className="ed-hide-phone">{"Preview"}</span></a>
          <button type="button" onClick={publish} disabled={!dirty} style={{height: "38px", padding: "0 16px", borderRadius: "4px", border: "0", background: BLUE, color: "#FFFFFF", fontSize: "14px", fontWeight: "600", cursor: dirty ? "pointer" : "default", opacity: dirty ? 1 : 0.6}}>{"Publish"}</button>
        </header>
        <div style={{flex: "1", minHeight: "0", display: "flex", gap: "12px"}}>
          <aside className="ed-left" style={{width: "272px", flex: "none", padding: "14px", boxSizing: "border-box", borderRadius: "14px", background: "#121214", display: "flex", flexDirection: "column", gap: "12px", overflow: "hidden"}}>
            <div style={{display: "flex", gap: "4px", padding: "4px", borderRadius: "10px", background: "#0A0A0B"}}>
              {(["blocks", "layers", "pages"] as const).map((t) => (
                <button key={t} type="button" aria-pressed={left === t} onClick={() => setLeft(t)} style={{flex: "1", height: "30px", borderRadius: "8px", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px", fontSize: "13px", background: left === t ? "#222226" : "transparent", color: left === t ? "#EDEDEF" : "#8E8E96", border: "0", cursor: "pointer", padding: "0"}}>
                  {t === "blocks" ? <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg> : t === "layers" ? EDITOR_ICONS.Layers : <span aria-hidden="true" style={{fontWeight: "700"}}>{"T"}</span>}
                  {t[0].toUpperCase() + t.slice(1)}</button>))}
            </div>
            {left === "blocks" && <label style={{height: "38px", padding: "0 12px", borderRadius: "8px", border: "1px solid #2A2A2F", display: "flex", alignItems: "center", gap: "8px", color: "#8E8E96", flex: "none"}}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true" style={{flex: "none"}}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
              <input aria-label="Search blocks" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} style={{flex: "1", minWidth: "0", border: "0", outline: "0", background: "transparent", color: "#EDEDEF", fontSize: "13px"}} />
            </label>}
            {left === "pages" ? <div style={{display: "flex", flexDirection: "column", gap: "2px"}}>
              <div style={{height: "36px", padding: "0 10px", borderRadius: "8px", display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", background: "#222226"}}>{EDITOR_ICONS.Page}{"Home"}</div>
              {[["store", "Store"], ["rules", "Rules"], ["join", "Join"]].map(([u, t]) => <a key={u} href={`/s/${slug}/${u}`} target="_blank" rel="noopener noreferrer" style={{height: "36px", padding: "0 10px", borderRadius: "8px", display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", color: "#8E8E96", textDecoration: "none"}}>{EDITOR_ICONS.Page}{t}<span style={{marginLeft: "auto", fontSize: "11px"}}>{"auto"}</span></a>)}
            </div> :             (left === "blocks" ? (
              <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", overflowY: "auto", alignContent: "start"}}>
                {shown.map((t) => (
                  <button key={t} type="button" title={`Add ${BLOCKS[t].label}: ${BLOCKS[t].hint}`} onClick={() => add(t)} style={{display: "flex", flexDirection: "column", gap: "6px", border: "0", background: "transparent", padding: "0", cursor: "pointer", textAlign: "left"}}>
                    {BLOCK_THUMBS[THUMB[t]]?.thumb}
                    <div style={{display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", color: "#8E8E96"}}>{labelIcon(t)}{BLOCKS[t].label}</div>
                  </button>))}
              </div>
            ) : (
              <div style={{display: "flex", flexDirection: "column", gap: "2px", overflowY: "auto"}}>
                {blocks.map((b, i) => (
                  <div key={b.id} onClick={() => setSel(b.id)} style={{height: "36px", padding: "0 6px 0 10px", borderRadius: "8px", display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", cursor: "pointer", background: sel === b.id ? "#222226" : "transparent", color: b.hidden ? "#55555C" : "#EDEDEF"}}>
                    {labelIcon(b.type)}<span style={{flex: "1", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{BLOCKS[b.type]?.label}{b.hidden && <span style={{color: "#8E8E96"}}>{b.hidden === "phone" ? " · desktop only" : " · phone only"}</span>}</span>
                    <button type="button" aria-label="Up" onClick={(e) => { e.stopPropagation(); move(i, -1); }} style={{...toolBtn, width: "24px", height: "24px"}}>{EDITOR_ICONS.Up}</button>
                    <button type="button" aria-label="Down" onClick={(e) => { e.stopPropagation(); move(i, 1); }} style={{...toolBtn, width: "24px", height: "24px"}}>{EDITOR_ICONS.Down}</button>
                  </div>))}
              </div>
            ))}
          </aside>
          <div className="ed-canvas" style={{flex: "1", minWidth: "0", borderRadius: "14px", background: "#060607", padding: "56px 40px 24px", overflow: "auto", display: "flex", justifyContent: "center", boxSizing: "border-box"}}>
            <div style={{width: `${100 / zoom}%`, maxWidth: phone ? "390px" : `${820 / zoom}px`, flex: "none", transform: `scale(${zoom})`, transformOrigin: "top center", height: "fit-content"}}>
              <div style={{width: "100%", padding: "18px", boxSizing: "border-box", borderRadius: "14px", background: "#0A0A0B", boxShadow: "0 0 0 1px #222226", display: "flex", flexDirection: "column", gap: "14px"}}>
                {blocks.map((b, i) => {
                  const on = b.id === sel;
                  const content = renderBlock(b, site) ?? <div style={{padding: "18px", borderRadius: "12px", background: "#121214", fontSize: "13px", color: "#8E8E96"}}>{`${BLOCKS[b.type]?.label}: shows once ${b.type === "store" ? "you have store items" : b.type === "discord" ? "you add a Discord invite in Branding" : "there's data for it"}.`}</div>;
                  return (
                    <div key={b.id} onClick={() => setSel(b.id)} style={{position: "relative", boxShadow: on ? `0 0 0 2px ${BLUE}` : "none", borderRadius: "12px", cursor: "pointer", opacity: b.hidden ? 0.45 : 1, marginTop: on && i === 0 ? "26px" : "0"}}>
                      {on && <span style={{position: "absolute", top: "-28px", left: "0", height: "22px", padding: "0 8px", borderRadius: "6px", background: BLUE, color: "#FFF", fontSize: "12px", fontWeight: "600", display: "flex", alignItems: "center", gap: "6px", zIndex: 2}}>{labelIcon(b.type)}{BLOCKS[b.type]?.label}</span>}
                      {on && <div style={{position: "absolute", top: "-40px", right: "0", display: "flex", gap: "2px", padding: "3px", borderRadius: "10px", background: BLUE, zIndex: 2}} onClick={(e) => e.stopPropagation()}>
                        <button type="button" aria-label="Move" title="Use the arrows to move" style={{...toolBtn, cursor: "default"}}>{EDITOR_ICONS.Move}</button>
                        <button type="button" aria-label="Up" onClick={() => move(i, -1)} style={toolBtn}>{EDITOR_ICONS.Up}</button>
                        <button type="button" aria-label="Down" onClick={() => move(i, 1)} style={toolBtn}>{EDITOR_ICONS.Down}</button>
                        <button type="button" aria-label="Duplicate" onClick={dup} style={toolBtn}>{EDITOR_ICONS.Duplicate}</button>
                        <button type="button" aria-label="Hide" title={b.hidden ? "Show everywhere" : `Hide on ${phone ? "phone" : "desktop"}`} onClick={hide} style={toolBtn}>{EDITOR_ICONS.Hide}</button>
                        <button type="button" aria-label="Delete" onClick={del} style={toolBtn}>{EDITOR_ICONS.Delete}</button>
                      </div>}
                      <div style={{pointerEvents: "none"}}>{content}</div>
                    </div>);
                })}
                {blocks.length === 0 && <div style={{padding: "40px", textAlign: "center", color: "#8E8E96", fontSize: "14px"}}>{"Add a block from the left."}</div>}
              </div>
            </div>
          </div>
          <aside className="ed-right" style={{width: "300px", flex: "none", padding: "16px", boxSizing: "border-box", borderRadius: "14px", background: "#121214", display: "flex", flexDirection: "column", gap: "18px", overflowY: "auto"}}>
            {cur ? <>
              <div style={{display: "flex", alignItems: "center", gap: "8px"}}>{labelIcon(cur.type)}<span style={{fontSize: "15px", fontWeight: "600", flex: "1"}}>{BLOCKS[cur.type]?.label}</span>
                <button type="button" aria-label="Duplicate" onClick={dup} style={iconBtn}>{EDITOR_ICONS.Duplicate}</button>
                <button type="button" aria-label="Delete" onClick={del} style={iconBtn}>{EDITOR_ICONS.Delete}</button></div>
              <Inspector block={cur} site={site} set={(props) => setBlocks(blocks.map((b) => (b.id === cur.id ? { ...b, props } : b)))} />
              <Group title="Show on"><div style={{display: "flex", gap: "4px", padding: "3px", borderRadius: "8px", background: "#0A0A0B"}}>
                {([["Desktop", "phone"], ["Phone", "desktop"], ["Both", undefined]] as const).map(([t, h]) => <button key={t} type="button" onClick={() => setBlocks(blocks.map((b) => (b.id === cur.id ? { ...b, hidden: h } : b)))} style={seg(cur.hidden === h)}>{t}</button>)}
              </div></Group>
            </> : <div style={{fontSize: "13px", color: "#8E8E96"}}>{"Click a block on the page to edit it."}</div>}
          </aside>
        </div>
        <nav className="ed-tabs" aria-label="Editor" style={{flex: "none", gap: "4px", padding: "4px", borderRadius: "12px", background: "#121214"}}>
          {([["page", "Page"], ["add", "Add block"], ["edit", cur ? `Edit ${BLOCKS[cur.type]?.label ?? ""}` : "Edit"]] as const).map(([k, t]) => (
            <button key={k} type="button" aria-pressed={pane === k} onClick={() => setPane(k)} style={{flex: "1", height: "40px", borderRadius: "9px", border: "0", fontSize: "14px", fontWeight: pane === k ? "600" : "500", background: pane === k ? "#222226" : "transparent", color: pane === k ? "#EDEDEF" : "#8E8E96", cursor: "pointer", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{t}</button>))}
        </nav>
      </div>
    </>
  );
}
