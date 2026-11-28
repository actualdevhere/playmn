// Site editor (/s/<slug>/admin/editor): build the server's home page from blocks. Laid out like the design's Editor boards.
import { useState, type CSSProperties } from "react";
import { useOutletContext } from "react-router-dom";
import { api } from "../lib/api";
import { BLOCKS, Blocks, defaultLayout, renderBlock, type Block, type Field } from "./blocks";
import type { Site } from "./ServerSite";

const panel: CSSProperties = {borderRadius: "14px", background: "#121214", padding: "14px", display: "flex", flexDirection: "column", gap: "8px", minWidth: "0"};
const field: CSSProperties = {height: "36px", padding: "0 10px", borderRadius: "8px", background: "#0A0A0B", border: "1px solid #2A2A2F", fontSize: "13px", color: "#EDEDEF", fontFamily: "inherit", outline: "0", width: "100%", boxSizing: "border-box"};
const btn: CSSProperties = {height: "36px", padding: "0 12px", borderRadius: "8px", background: "#19191C", color: "#EDEDEF", fontSize: "13px", border: "0", cursor: "pointer", fontFamily: "inherit", display: "inline-flex", alignItems: "center", gap: "6px", textDecoration: "none"};
const icon = (d: string) => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
const uid = () => Math.random().toString(36).slice(2, 10);

function FieldInput({ f, value, onChange, site }: { f: Field; value: unknown; onChange: (v: unknown) => void; site: Site }) {
  const label = <span style={{fontSize: "12px", color: "#8E8E96"}}>{f.label}</span>;
  if (f.kind === "toggle") return <label style={{display: "flex", alignItems: "center", gap: "8px", fontSize: "13px"}}><input type="checkbox" checked={value !== false} onChange={(e) => onChange(e.target.checked)} style={{accentColor: site.accent}} />{f.label}</label>;
  if (f.kind === "choice") return <div style={{display: "flex", flexDirection: "column", gap: "4px"}}>{label}<div style={{display: "flex", gap: "4px", padding: "3px", borderRadius: "8px", background: "#0A0A0B", border: "1px solid #2A2A2F"}}>{f.choices!.map((c) => <button key={c} type="button" onClick={() => onChange(c)} style={{flex: "1", height: "28px", borderRadius: "6px", border: "0", cursor: "pointer", fontFamily: "inherit", fontSize: "12px", background: value === c ? "#222226" : "transparent", color: value === c ? "#EDEDEF" : "#8E8E96"}}>{c}</button>)}</div></div>;
  if (f.kind === "textarea") return <label style={{display: "flex", flexDirection: "column", gap: "4px"}}>{label}<textarea className="design-input" rows={5} value={String(value ?? "")} maxLength={600} onChange={(e) => onChange(e.target.value)} style={{...field, height: "auto", padding: "8px 10px", resize: "vertical", lineHeight: "1.5"}} /></label>;
  if (f.kind === "number") return <label style={{display: "flex", flexDirection: "column", gap: "4px"}}>{label}<input className="design-input" type="number" value={Number(value ?? 0)} onChange={(e) => onChange(Number(e.target.value))} style={field} /></label>;
  if (f.kind === "image") return (
    <div style={{display: "flex", flexDirection: "column", gap: "4px"}}>{label}
      <div style={{display: "flex", gap: "6px"}}>{[site.banner, "/blob/7a8e310191519f54957ac5f25b177bbd.jpg", "/blob/4c3ab044d482a0e3b14c803ef4918413.jpg"].filter((x, i, a) => a.indexOf(x) === i).map((src) => (
        <button key={src} type="button" onClick={() => onChange(src)} style={{width: "64px", height: "40px", padding: "0", borderRadius: "6px", overflow: "hidden", border: "0", cursor: "pointer", boxShadow: value === src ? `0 0 0 2px ${site.accent}` : "inset 0 0 0 1px #2A2A2F"}}><img src={src} alt="" style={{width: "100%", height: "100%", objectFit: "cover"}} /></button>))}</div>
      <span style={{fontSize: "11px", color: "#55555C"}}>{"Upload a new banner in Branding."}</span>
    </div>);
  if (f.kind === "pairs") {
    const list = Array.isArray(value) ? (value as Record<string, string>[]) : [];
    const [a, b] = f.pair!;
    const set = (i: number, k: string, v: string) => onChange(list.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
    return (
      <div style={{display: "flex", flexDirection: "column", gap: "6px"}}>{label}
        {list.map((x, i) => (
          <div key={i} style={{display: "flex", flexDirection: "column", gap: "4px", padding: "8px", borderRadius: "8px", background: "#0A0A0B"}}>
            <div style={{display: "flex", gap: "4px"}}><input className="design-input" value={x[a] ?? ""} placeholder={a === "q" ? "Question" : "Title"} onChange={(e) => set(i, a, e.target.value)} style={{...field, flex: "1"}} /><button type="button" aria-label="Remove" onClick={() => onChange(list.filter((_, j) => j !== i))} style={{...btn, width: "36px", justifyContent: "center", padding: "0"}}>{"×"}</button></div>
            <textarea className="design-input" rows={2} value={x[b] ?? ""} placeholder={b === "a" ? "Answer" : "Text"} onChange={(e) => set(i, b, e.target.value)} style={{...field, height: "auto", padding: "6px 10px", resize: "vertical"}} />
          </div>))}
        {list.length < 12 && <button type="button" onClick={() => onChange([...list, { [a]: "", [b]: "" }])} style={btn}>{"+ Add"}</button>}
      </div>);
  }
  return <label style={{display: "flex", flexDirection: "column", gap: "4px"}}>{label}<input className="design-input" value={String(value ?? "")} maxLength={200} onChange={(e) => onChange(e.target.value)} style={field} /></label>;
}

export default function SiteEditor() {
  const site = useOutletContext<Site>();
  const initial = (site.layout?.blocks as Block[] | undefined) ?? defaultLayout(site);
  const [blocks, setBlocks] = useState<Block[]>(initial);
  const [saved, setSaved] = useState(JSON.stringify(initial));
  const [sel, setSel] = useState<string | null>(initial[0]?.id ?? null);
  const [tab, setTab] = useState<"layers" | "blocks">("layers");
  const [zoom, setZoom] = useState(0.75);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const dirty = JSON.stringify(blocks) !== saved;
  const cur = blocks.find((b) => b.id === sel) ?? null;
  const update = (id: string, patch: Partial<Block>) => setBlocks((bs) => bs.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  const move = (i: number, d: number) => setBlocks((bs) => { const n = [...bs]; const j = i + d; if (j < 0 || j >= n.length) return bs; [n[i], n[j]] = [n[j], n[i]]; return n; });
  const add = (type: string) => { const b: Block = { id: `${type}-${uid()}`, type, props: BLOCKS[type].defaults(site) }; setBlocks((bs) => { const i = cur ? bs.findIndex((x) => x.id === cur.id) + 1 : bs.length; return [...bs.slice(0, i), b, ...bs.slice(i)]; }); setSel(b.id); setTab("layers"); };
  const publish = () => { setMsg(null); api<{ layout: { blocks: Block[] } }>(`/owner/layout?server=${site.id}`, { method: "PUT", body: { blocks } }).then((r) => { setSaved(JSON.stringify(r.layout.blocks)); setBlocks(r.layout.blocks); setMsg({ text: "Published.", ok: true }); }).catch((e: Error) => setMsg({ text: e.message, ok: false })); };
  const reset = () => { if (confirm("Go back to the default layout? Your blocks are replaced.")) setBlocks(defaultLayout(site)); };

  return (
    <main style={{flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "12px", padding: "8px 8px 0"}}>
      <div style={{display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap"}}>
        <span style={{fontSize: "22px", fontWeight: "700", letterSpacing: "-0.02em"}}>{"Site editor"}</span>
        <span style={{...btn, background: "#121214", cursor: "default"}}>{"Home"}</span>
        <span style={{flex: "1"}} />
        {msg && <span role="status" style={{fontSize: "13px", color: msg.ok ? "#4ADE80" : "#FF8A5B"}}>{msg.text}</span>}
        {dirty && <span style={{fontSize: "13px", color: "#FBBF24"}}>{"Unpublished changes"}</span>}
        <div style={{display: "flex", gap: "2px", padding: "3px", borderRadius: "8px", background: "#121214"}}>{[0.5, 0.75, 1].map((z) => <button key={z} type="button" onClick={() => setZoom(z)} style={{height: "30px", padding: "0 10px", borderRadius: "6px", border: "0", cursor: "pointer", fontFamily: "inherit", fontSize: "12px", background: zoom === z ? "#222226" : "transparent", color: zoom === z ? "#EDEDEF" : "#8E8E96"}}>{`${z * 100}%`}</button>)}</div>
        <button type="button" onClick={reset} style={btn}>{"Default layout"}</button>
        <a href={`/s/${site.slug}`} target="_blank" rel="noopener noreferrer" style={btn}>{"Preview ↗"}</a>
        <button type="button" disabled={!dirty} onClick={publish} style={{...btn, background: site.accent, color: "#FFF", fontWeight: "600", opacity: dirty ? 1 : 0.5}}>{"Publish"}</button>
      </div>
      <div className="editor-grid" style={{display: "grid", gridTemplateColumns: "240px 1fr 280px", gap: "12px", alignItems: "start", minHeight: "0"}}>
        <div style={{...panel, position: "sticky", top: "12px"}}>
          <div role="tablist" style={{display: "flex", gap: "4px", padding: "3px", borderRadius: "8px", background: "#0A0A0B"}}>
            {(["layers", "blocks"] as const).map((t) => <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} style={{flex: "1", height: "30px", borderRadius: "6px", border: "0", cursor: "pointer", fontFamily: "inherit", fontSize: "13px", background: tab === t ? "#222226" : "transparent", color: tab === t ? "#EDEDEF" : "#8E8E96"}}>{t === "layers" ? "Layers" : "Add block"}</button>)}
          </div>
          {tab === "layers" ? blocks.map((b, i) => (
            <div key={b.id} onClick={() => setSel(b.id)} style={{display: "flex", alignItems: "center", gap: "4px", padding: "6px 6px 6px 10px", borderRadius: "8px", cursor: "pointer", background: sel === b.id ? "#222226" : "transparent", boxShadow: sel === b.id ? `inset 2px 0 0 ${site.accent}` : "none", opacity: b.hidden ? 0.6 : 1}}>
              <span style={{flex: "1", fontSize: "13px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{BLOCKS[b.type]?.label ?? b.type}{b.hidden && <span style={{fontSize: "11px", color: "#8E8E96"}}>{` · ${b.hidden === "phone" ? "desktop only" : "phone only"}`}</span>}</span>
              <button type="button" aria-label="Move up" onClick={(e) => { e.stopPropagation(); move(i, -1); }} style={{...btn, width: "26px", height: "26px", padding: "0", justifyContent: "center", background: "transparent"}}>{icon("M6 15l6-6 6 6")}</button>
              <button type="button" aria-label="Move down" onClick={(e) => { e.stopPropagation(); move(i, 1); }} style={{...btn, width: "26px", height: "26px", padding: "0", justifyContent: "center", background: "transparent"}}>{icon("M6 9l6 6 6-6")}</button>
            </div>))
            : Object.entries(BLOCKS).map(([type, m]) => (
              <button key={type} type="button" onClick={() => add(type)} style={{display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "2px", padding: "8px 10px", borderRadius: "8px", background: "#0A0A0B", border: "0", cursor: "pointer", color: "#EDEDEF", fontFamily: "inherit", textAlign: "left"}}>
                <span style={{fontSize: "13px", fontWeight: "600"}}>{`+ ${m.label}`}</span><span style={{fontSize: "11px", color: "#8E8E96"}}>{m.hint}</span>
              </button>))}
        </div>
        <div style={{borderRadius: "14px", background: "#0A0A0B", boxShadow: "inset 0 0 0 1px #222226", overflow: "hidden", minWidth: "0"}}>
          <div style={{width: `${100 / zoom}%`, transform: `scale(${zoom})`, transformOrigin: "top left", padding: "16px", boxSizing: "border-box"}}>
            <div style={{display: "flex", flexDirection: "column", gap: "24px"}}>
              {blocks.map((b) => (
                <div key={b.id} onClick={() => setSel(b.id)} style={{position: "relative", cursor: "pointer", borderRadius: "12px", outline: sel === b.id ? `2px solid ${site.accent}` : "2px solid transparent", outlineOffset: "6px", opacity: b.hidden ? 0.55 : 1}}>
                  {sel === b.id && <span style={{position: "absolute", top: "-30px", left: "0", zIndex: 2, height: "22px", padding: "0 8px", borderRadius: "6px", background: site.accent, color: "#FFF", fontSize: "12px", display: "inline-flex", alignItems: "center"}}>{BLOCKS[b.type]?.label}</span>}
                  <div style={{pointerEvents: "none"}}>{renderBlock(b, site) ?? <div style={{padding: "18px", borderRadius: "12px", background: "#121214", fontSize: "13px", color: "#8E8E96"}}>{`${BLOCKS[b.type]?.label}: nothing to show yet (it appears once you have ${b.type === "store" ? "store items" : b.type === "discord" ? "a Discord invite in Branding" : "data for it"}).`}</div>}</div>
                </div>))}
            </div>
          </div>
        </div>
        <div style={{...panel, position: "sticky", top: "12px"}}>
          {cur ? <>
            <div style={{display: "flex", alignItems: "center"}}><span style={{flex: "1", fontSize: "15px", fontWeight: "700"}}>{BLOCKS[cur.type]?.label}</span>
              <button type="button" onClick={() => { const i = blocks.findIndex((b) => b.id === cur.id); setBlocks(blocks.filter((b) => b.id !== cur.id)); setSel(blocks[i + 1]?.id ?? blocks[i - 1]?.id ?? null); }} style={{...btn, color: "#FF8A5B", background: "transparent"}}>{"Delete"}</button></div>
            {(BLOCKS[cur.type]?.fields ?? []).map((f) => <FieldInput key={f.key} f={f} site={site} value={cur.props[f.key]} onChange={(v) => update(cur.id, { props: { ...cur.props, [f.key]: v } })} />)}
            {BLOCKS[cur.type]?.fields.length === 0 && <span style={{fontSize: "12px", color: "#8E8E96"}}>{"This block fills itself from your server's data."}</span>}
            <div style={{display: "flex", flexDirection: "column", gap: "4px", paddingTop: "8px", borderTop: "1px solid #19191C"}}><span style={{fontSize: "12px", color: "#8E8E96"}}>{"Show on"}</span>
              <div style={{display: "flex", gap: "4px", padding: "3px", borderRadius: "8px", background: "#0A0A0B", border: "1px solid #2A2A2F"}}>{([["Both", undefined], ["Desktop", "phone"], ["Phone", "desktop"]] as const).map(([t, h]) => (
                <button key={t} type="button" onClick={() => update(cur.id, { hidden: h })} style={{flex: "1", height: "28px", borderRadius: "6px", border: "0", cursor: "pointer", fontFamily: "inherit", fontSize: "12px", background: cur.hidden === h ? "#222226" : "transparent", color: cur.hidden === h ? "#EDEDEF" : "#8E8E96"}}>{t}</button>))}</div></div>
          </> : <span style={{fontSize: "13px", color: "#8E8E96"}}>{"Click a block to edit it."}</span>}
        </div>
      </div>
    </main>
  );
}

export { Blocks };
