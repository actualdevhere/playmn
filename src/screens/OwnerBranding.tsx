// Owner dashboard: branding for the server's own website (/s/<slug>). Built from the design's Branding board.
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { Link, Navigate } from "react-router-dom";
import { NoServer, useOwnerServer } from "../components/owner-kit";
import { api } from "../lib/api";
import { loginPath, useSession } from "../lib/session";

type Brand = { tagline: string; discord: string; website: string; bedrockPort: number | null; footer: string; rounded: boolean; rules: { title: string; text: string }[]; punishments: { when: string; what: string }[] };
type Data = { brand: Brand; banner: string; presets: string[]; accent: string; logo: string | null; description: string; address: string; slug: string };

/** Reads an image file, scales it down to fit maxW×maxH and returns a JPEG/PNG data URL. */
export function readImage(file: File, maxW: number, maxH: number, png = false): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, maxW / img.width, maxH / img.height);
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL(png ? "image/png" : "image/jpeg", 0.82));
    };
    img.onerror = () => reject(new Error("That file isn't an image."));
    img.src = URL.createObjectURL(file);
  });
}

/** /owner/branding (old link): branding lives in each server's own admin panel now. */
export default function OwnerBrandingRedirect() {
  const { user, loaded } = useSession();
  const { servers } = useOwnerServer();
  if (loaded && !user) return <Navigate to={loginPath()} replace />;
  if (!servers) return null;
  return servers.length ? <Navigate to={`/s/${servers[0].slug}/admin/branding`} replace /> : <main style={{flex: "1", padding: "8px"}}><NoServer what="brand its website" /></main>;
}

const SW = ["#4F5BEA", "#7C3AED", "#DB2777", "#DC2626", "#EA580C", "#16A34A", "#0891B2"];
const sec: CSSProperties = {padding: "20px", borderRadius: "6px", background: "#121214", display: "flex", flexDirection: "column", gap: "16px", minWidth: "0"};
const h3: CSSProperties = {margin: "0", fontSize: "12px", fontWeight: "600", letterSpacing: ".08em", textTransform: "uppercase", color: "#8E8E96"};
const lab: CSSProperties = {display: "flex", flexDirection: "column", gap: "8px", fontSize: "13px", color: "#8E8E96", minWidth: "0"};
const inp: CSSProperties = {height: "40px", padding: "0 12px", borderRadius: "8px", background: "#0A0A0B", border: "1px solid #1F1F23", color: "#EDEDEF", fontSize: "14px", fontFamily: "inherit", outline: "0", width: "100%", boxSizing: "border-box"};
const mono: CSSProperties = {...inp, fontFamily: "'JetBrains Mono', ui-monospace, monospace"};
const drop: CSSProperties = {minHeight: "72px", borderRadius: "10px", background: "#0A0A0B", border: "1px dashed #26262B", display: "flex", alignItems: "center", gap: "12px", padding: "8px 14px", color: "#EDEDEF", boxSizing: "border-box"};
const gBtn: CSSProperties = {height: "38px", padding: "0 16px", borderRadius: "4px", border: "0", background: "#222226", color: "#EDEDEF", fontSize: "14px", cursor: "pointer", fontFamily: "inherit", flex: "none", textDecoration: "none", display: "inline-flex", alignItems: "center"};
const segB = (on: boolean): CSSProperties => ({height: "34px", padding: "0 14px", borderRadius: "4px", border: "0", fontSize: "13px", background: on ? "#222226" : "transparent", color: on ? "#EDEDEF" : "#8E8E96", cursor: "pointer", fontFamily: "inherit"});
const two: CSSProperties = {display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "16px"};

/** The Branding page of a server's admin panel (/s/<slug>/admin/branding): the design's AdminBranding board. */
export function BrandingEditor({ serverId, serverName }: { serverId: string; serverName: string }) {
  const sid = serverId;
  const [d, setD] = useState<Data | null>(null);
  const [draft, setDraft] = useState<Data | null>(null);
  const [tab, setTab] = useState<"look" | "rules">("look");
  const [view, setView] = useState<"web" | "game" | "discord">("web");
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const load = useCallback(() => { if (sid) api<Data>(`/owner/branding?server=${sid}`).then((x) => { setD(x); setDraft(x); }).catch(() => {}); }, [sid]);
  useEffect(() => { setD(null); setDraft(null); load(); }, [load]);
  const set = (p: Partial<Data>) => setDraft((o) => (o ? { ...o, ...p } : o));
  const setBrand = (p: Partial<Brand>) => setDraft((o) => (o ? { ...o, brand: { ...o.brand, ...p } } : o));
  const count = d && draft ? (["accent", "logo", "banner", "description", "address"] as const).filter((k) => d[k] !== draft[k]).length + (Object.keys(draft.brand) as (keyof Brand)[]).filter((k) => JSON.stringify(d.brand[k]) !== JSON.stringify(draft.brand[k])).length : 0;
  const publish = () => {
    if (!draft || !d) return;
    setMsg(null);
    const body: Record<string, unknown> = { ...draft.brand, accent: draft.accent, description: draft.description, address: draft.address };
    if (draft.logo !== d.logo) body.logo = draft.logo;
    if (draft.banner !== d.banner) body.banner = draft.banner;
    api<Data>(`/owner/branding?server=${sid}`, { method: "PUT", body }).then((x) => { setD(x); setDraft(x); setMsg({ text: "Published. Your site is updated.", ok: true }); }).catch((e: Error) => setMsg({ text: e.message, ok: false }));
  };
  const upload = (kind: "logo" | "banner") => {
    const input = document.createElement("input");
    input.type = "file"; input.accept = "image/png,image/jpeg,image/webp";
    input.onchange = () => { const f = input.files?.[0]; if (!f) return; (kind === "logo" ? readImage(f, 256, 256, true) : readImage(f, 1800, 960)).then((url) => set(kind === "logo" ? { logo: url } : { banner: url })).catch((e: Error) => setMsg({ text: e.message, ok: false })); };
    input.click();
  };
  if (!draft) return <div aria-busy="true" style={{minHeight: "300px"}} />;
  const b = draft.brand;
  const logo = (px: number) => draft.logo ? <img alt={`${serverName} logo`} height={px} src={draft.logo} style={{width: `${px}px`, height: `${px}px`, flex: "none", objectFit: "contain"}} width={px} />
    : <span style={{width: `${px}px`, height: `${px}px`, flex: "none", borderRadius: `${Math.round(px / 4)}px`, background: draft.accent, fontSize: `${Math.round(px / 2)}px`, fontWeight: "800", display: "flex", alignItems: "center", justifyContent: "center", color: "#FFF"}}>{serverName[0]?.toUpperCase()}</span>;
  const bannerName = draft.banner.startsWith("data:") ? "new upload" : draft.banner.includes("7a8e31") ? "night.jpg" : draft.banner.includes("4c3ab0") ? "day.jpg" : "your banner";
  const r = (px: number) => (b.rounded ? `${px}px` : `${Math.min(3, px)}px`);
  const toggle = (on: boolean, name: string, onChange: (v: boolean) => void) => <button type="button" role="switch" aria-checked={on} aria-label={name} onClick={() => onChange(!on)} style={{display: "inline-block", width: "40px", height: "22px", borderRadius: "11px", background: on ? "#4F5BEA" : "#222226", position: "relative", flex: "none", border: "0", padding: "0", cursor: "pointer"}}><span style={{position: "absolute", top: "3px", ...(on ? {right: "3px"} : {left: "3px"}), width: "16px", height: "16px", borderRadius: "50%", background: "#FFFFFF"}} /></button>;

  return (
    <div style={{display: "flex", flexDirection: "column", gap: "20px"}}>
      <div style={{display: "flex", alignItems: "center", gap: "12px", padding: "14px 18px", borderRadius: "10px", background: "#121214", flexWrap: "wrap"}}>
        <span style={{width: "8px", height: "8px", borderRadius: "50%", background: count ? "#FBBF24" : "#4ADE80"}} />
        <span role="status" style={{fontSize: "14px", flex: "1", minWidth: "140px", color: msg && !msg.ok ? "#FF8A5B" : "#EDEDEF"}}>{msg && (!msg.ok || !count) ? msg.text : count ? `${count} unsaved change${count === 1 ? "" : "s"}` : "Everything is published"}</span>
        {count > 0 && <button type="button" onClick={() => { setDraft(d); setMsg(null); }} style={gBtn}>{"Discard"}</button>}
        <Link style={gBtn} to={`/s/${draft.slug}/admin/editor`}>{"Edit layout"}</Link>
        <button type="button" disabled={!count} onClick={publish} style={{...gBtn, background: "#4F5BEA", color: "#FFFFFF", fontWeight: "600", opacity: count ? 1 : 0.5, cursor: count ? "pointer" : "default"}}>{"Publish brand"}</button>
      </div>
      <div role="tablist" style={{display: "flex", gap: "4px", padding: "4px", borderRadius: "6px", background: "#121214", alignSelf: "flex-start", width: "max-content"}}>
        <button type="button" role="tab" aria-selected={tab === "look"} onClick={() => setTab("look")} style={segB(tab === "look")}>{"Look"}</button>
        <button type="button" role="tab" aria-selected={tab === "rules"} onClick={() => setTab("rules")} style={segB(tab === "rules")}>{"Rules & punishments"}</button>
      </div>
      <div className="site-grid" style={{display: "grid", gridTemplateColumns: "minmax(0,1fr) 420px", gap: "20px", alignItems: "start"}}>
        <div style={{display: "flex", flexDirection: "column", gap: "16px", minWidth: "0"}}>
          {tab === "look" ? <>
            <section style={sec}>
              <h3 style={h3}>{"Identity"}</h3>
              <div className="site-grid" style={two}>
                <label style={lab}>{"Server name"}<input className="design-input" value={serverName} disabled title="Change the name in your Playmn dashboard" style={{...inp, opacity: 0.6}} /></label>
                <label style={lab}>{"Short tagline"}<input className="design-input" value={b.tagline} maxLength={80} placeholder="Vanilla semi-anarchy" onChange={(e) => setBrand({ tagline: e.target.value })} style={inp} /></label>
              </div>
              <label style={lab}>{"About"}<textarea className="design-input" rows={3} value={draft.description} maxLength={300} placeholder="What makes your server worth joining?" onChange={(e) => set({ description: e.target.value })} style={{...inp, height: "auto", padding: "10px 12px", resize: "vertical", lineHeight: "1.5"}} /></label>
              <div style={lab}>{"Logo"}<div style={{...drop, minHeight: "84px"}}>{logo(48)}<span style={{fontSize: "13px", flex: "1", minWidth: "0"}}>{draft.logo ? "Square PNG · also your tab icon" : "No logo yet: we show your first letter"}</span>
                {draft.logo && <button type="button" onClick={() => set({ logo: null })} style={{...gBtn, background: "transparent", color: "#8E8E96"}}>{"Remove"}</button>}
                <button type="button" onClick={() => upload("logo")} style={gBtn}>{draft.logo ? "Replace" : "Upload"}</button></div></div>
            </section>
            <section style={sec}>
              <h3 style={h3}>{"Colours"}</h3>
              <div style={{display: "flex", flexDirection: "column", gap: "10px", fontSize: "13px", color: "#8E8E96"}}>{"Accent"}
                <div style={{display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap"}}>
                  {SW.map((c) => <button key={c} type="button" aria-label={c} aria-pressed={draft.accent.toUpperCase() === c} onClick={() => set({ accent: c })} style={{width: "34px", height: "34px", borderRadius: "10px", background: c, border: "0", padding: "0", cursor: "pointer", boxShadow: draft.accent.toUpperCase() === c ? "0 0 0 2px #121214, 0 0 0 4px #FFFFFF" : "none"}} />)}
                  <label title="Pick any colour" style={{marginLeft: "8px", height: "34px", padding: "0 10px 0 4px", borderRadius: "8px", background: "#0A0A0B", border: "1px solid #1F1F23", fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontSize: "13px", color: "#EDEDEF", display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", boxShadow: SW.includes(draft.accent.toUpperCase()) ? "none" : "0 0 0 2px #121214, 0 0 0 4px #FFFFFF"}}>
                    <input type="color" aria-label="Custom accent colour" value={draft.accent} onChange={(e) => set({ accent: e.target.value.toUpperCase() })} style={{width: "26px", height: "26px", border: "0", background: "transparent", padding: "0", cursor: "pointer"}} />{draft.accent.toUpperCase()}</label>
                </div>
              </div>
              <div style={{display: "flex", alignItems: "center", gap: "12px"}}><div style={{flex: "1"}}><div style={{fontWeight: "500"}}>{"Dark theme"}</div><div style={{marginTop: "3px", fontSize: "13px", color: "#8E8E96"}}>{"Light theme coming later"}</div></div><span aria-label="On" role="img" style={{display: "inline-block", width: "40px", height: "22px", borderRadius: "11px", background: "#4F5BEA", position: "relative", flex: "none", opacity: 0.6}}><span style={{position: "absolute", top: "3px", right: "3px", width: "16px", height: "16px", borderRadius: "50%", background: "#FFFFFF"}} /></span></div>
              <div style={{display: "flex", alignItems: "center", gap: "12px"}}><div style={{flex: "1"}}><div style={{fontWeight: "500"}}>{"Rounded panels"}</div><div style={{marginTop: "3px", fontSize: "13px", color: "#8E8E96"}}>{"Off = sharper corners"}</div></div>{toggle(b.rounded, "Rounded panels", (v) => setBrand({ rounded: v }))}</div>
            </section>
            <section style={sec}>
              <h3 style={h3}>{"Images"}</h3>
              <div style={lab}>{"Home banner"}<div style={drop}><span style={{position: "relative", width: "96px", height: "56px", borderRadius: "8px", overflow: "hidden", flex: "none"}}><img alt="" aria-hidden="true" src={draft.banner} style={{position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "cover", objectPosition: "center 60%"}} /></span><span style={{fontSize: "13px", flex: "1", minWidth: "0"}}>{`${bannerName} · also used on Rules and Help`}</span><button type="button" onClick={() => upload("banner")} style={gBtn}>{"Replace"}</button></div></div>
              <div style={{display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center"}}><span style={{fontSize: "13px", color: "#8E8E96", marginRight: "4px"}}>{"Or pick one:"}</span>
                {draft.presets.map((p) => <button key={p} type="button" aria-label="Use this banner" onClick={() => set({ banner: p })} style={{width: "72px", height: "42px", borderRadius: "6px", border: "0", padding: "0", cursor: "pointer", overflow: "hidden", boxShadow: draft.banner === p ? "0 0 0 2px #4F5BEA" : "none"}}><img src={p} alt="" style={{width: "100%", height: "100%", objectFit: "cover"}} /></button>)}</div>
              <div style={{fontSize: "13px", color: "#8E8E96"}}>{"Best size 1600 × 900. Darkened automatically so text stays readable."}</div>
            </section>
            <section style={sec}>
              <h3 style={h3}>{"Server & links"}</h3>
              <div className="site-grid" style={two}>
                <label style={lab}>{"Server IP"}<input className="design-input" value={draft.address} placeholder="play.yourserver.mn" onChange={(e) => set({ address: e.target.value })} style={mono} /></label>
                <label style={lab}>{"Bedrock port"}<input className="design-input" inputMode="numeric" value={b.bedrockPort ?? ""} placeholder="Java only" onChange={(e) => { const v = e.target.value.replace(/\D/g, "").slice(0, 5); setBrand({ bedrockPort: v ? Number(v) : null }); }} style={mono} /></label>
                <label style={lab}>{"Discord invite"}<input className="design-input" value={b.discord} placeholder="discord.gg/yourserver" onChange={(e) => setBrand({ discord: e.target.value })} style={mono} /></label>
                <label style={lab}>{"Website"}<input className="design-input" value={b.website} placeholder="yourserver.mn" onChange={(e) => setBrand({ website: e.target.value })} style={mono} /></label>
              </div>
              <label style={lab}>{"Footer text"}<input className="design-input" value={b.footer} maxLength={120} placeholder={`${serverName} · Not affiliated with Mojang or Microsoft.`} onChange={(e) => setBrand({ footer: e.target.value })} style={inp} /></label>
            </section>
          </> : <>
            <section style={{...sec, gap: "0"}}>
              <div style={{display: "flex", alignItems: "center", marginBottom: "12px"}}><h3 style={h3}>{"Rules"}</h3><button type="button" onClick={() => setBrand({ rules: [...b.rules, { title: "", text: "" }] })} style={{...gBtn, marginLeft: "auto", height: "32px", padding: "0 12px", fontSize: "13px"}}>{"+ Add rule"}</button></div>
              {b.rules.length === 0 && <div style={{padding: "12px 0", borderTop: "1px solid #1C1C1F", fontSize: "13px", color: "#8E8E96"}}>{"No rules yet. Add a few so players know what's allowed."}</div>}
              {b.rules.map((x, i) => (
                <div key={i} style={{display: "flex", gap: "12px", alignItems: "flex-start", padding: "12px 0", borderTop: "1px solid #1C1C1F"}}>
                  <span style={{width: "24px", paddingTop: "11px", fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontSize: "14px", color: "#8E8E96", flex: "none"}}>{String(i + 1).padStart(2, "0")}</span>
                  <div style={{flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "6px"}}>
                    <input className="design-input" aria-label={`Rule ${i + 1}`} value={x.title} maxLength={60} placeholder="Be respectful" onChange={(e) => setBrand({ rules: b.rules.map((y, j) => (j === i ? { ...y, title: e.target.value } : y)) })} style={inp} />
                    <input className="design-input" aria-label={`Rule ${i + 1} details`} value={x.text} maxLength={240} placeholder="Details (optional)" onChange={(e) => setBrand({ rules: b.rules.map((y, j) => (j === i ? { ...y, text: e.target.value } : y)) })} style={{...inp, height: "36px", fontSize: "13px"}} />
                  </div>
                  <span style={{display: "flex", flexDirection: "column", gap: "4px", flex: "none"}}>
                    <button type="button" aria-label={`Move rule ${i + 1} up`} disabled={i === 0} onClick={() => { const n = [...b.rules]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; setBrand({ rules: n }); }} style={{...gBtn, width: "34px", height: "26px", padding: "0", justifyContent: "center", opacity: i ? 1 : 0.35}}>{"↑"}</button>
                    <button type="button" aria-label={`Remove rule ${i + 1}`} onClick={() => setBrand({ rules: b.rules.filter((_, j) => j !== i) })} style={{...gBtn, width: "34px", height: "26px", padding: "0", justifyContent: "center"}}>{"×"}</button>
                  </span>
                </div>))}
            </section>
            <section style={{...sec, gap: "0"}}>
              <div style={{display: "flex", alignItems: "center", marginBottom: "12px"}}><h3 style={h3}>{"Punishments"}</h3><button type="button" onClick={() => setBrand({ punishments: [...b.punishments, { when: "", what: "" }] })} style={{...gBtn, marginLeft: "auto", height: "32px", padding: "0 12px", fontSize: "13px"}}>{"+ Add"}</button></div>
              {b.punishments.length === 0 && <div style={{padding: "12px 0", borderTop: "1px solid #1C1C1F", fontSize: "13px", color: "#8E8E96"}}>{"Optional. Shown next to your rules, e.g. First time → Warning."}</div>}
              {b.punishments.map((x, i) => (
                <div key={i} style={{display: "flex", gap: "8px", alignItems: "center", padding: "10px 0", borderTop: "1px solid #1C1C1F"}}>
                  <input className="design-input" aria-label={`When ${i + 1}`} value={x.when} maxLength={60} placeholder="First time" onChange={(e) => setBrand({ punishments: b.punishments.map((y, j) => (j === i ? { ...y, when: e.target.value } : y)) })} style={{...inp, flex: "1"}} />
                  <span style={{color: "#55555C"}}>{"→"}</span>
                  <input className="design-input" aria-label={`Punishment ${i + 1}`} value={x.what} maxLength={60} placeholder="Warning" onChange={(e) => setBrand({ punishments: b.punishments.map((y, j) => (j === i ? { ...y, what: e.target.value } : y)) })} style={{...inp, flex: "1"}} />
                  <button type="button" aria-label={`Remove punishment ${i + 1}`} onClick={() => setBrand({ punishments: b.punishments.filter((_, j) => j !== i) })} style={{...gBtn, width: "34px", padding: "0", justifyContent: "center"}}>{"×"}</button>
                </div>))}
            </section>
          </>}
        </div>
        <div style={{display: "flex", flexDirection: "column", gap: "16px", position: "sticky", top: "16px", minWidth: "0"}}>
          <section style={sec}>
            <div style={{display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap"}}><h3 style={h3}>{"Live preview"}</h3>
              <span style={{marginLeft: "auto"}}><div role="tablist" style={{display: "flex", gap: "4px", padding: "4px", borderRadius: "6px", background: "#0A0A0B"}}>
                {([["web", "Website"], ["game", "In-game"], ["discord", "Discord"]] as const).map(([k, t]) => <button key={k} type="button" role="tab" aria-selected={view === k} onClick={() => setView(k)} style={segB(view === k)}>{t}</button>)}
              </div></span></div>
            {view === "web" && <div aria-hidden="true" style={{height: "260px", borderRadius: "10px", background: "#0A0A0B", display: "flex", gap: "8px", padding: "8px", overflow: "hidden"}}>
              <div style={{width: "110px", flex: "none", borderRadius: r(8), background: "#121214", padding: "8px", display: "flex", flexDirection: "column", gap: "4px"}}>
                <div style={{display: "flex", alignItems: "center", gap: "6px", paddingBottom: "6px", minWidth: "0"}}>{logo(16)}<span style={{fontSize: "10px", fontWeight: "700", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{serverName}</span></div>
                {[40, 46, 52, 58].map((w, i) => <div key={w} style={{height: "18px", borderRadius: "4px", background: i ? "transparent" : "#19191C", display: "flex", alignItems: "center", gap: "6px", padding: "0 6px"}}><span style={{width: "8px", height: "8px", borderRadius: "2px", background: i ? "#8E8E96" : "#EDEDEF"}} /><span style={{height: "5px", width: `${w}px`, borderRadius: "3px", background: i ? "#222226" : "#EDEDEF"}} /></div>)}
              </div>
              <div style={{flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "8px"}}>
                <div style={{position: "relative", height: "120px", borderRadius: r(8), overflow: "hidden"}}><img alt="" src={draft.banner} style={{position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "cover", objectPosition: "center 60%"}} /><div style={{position: "absolute", inset: "0", background: "linear-gradient(0deg, rgba(10,10,11,.85), rgba(10,10,11,.1) 70%)"}} />
                  <div style={{position: "absolute", left: "10px", right: "10px", bottom: "10px", display: "flex", alignItems: "center", gap: "6px", minWidth: "0"}}>{logo(22)}<span style={{fontSize: "16px", fontWeight: "800", textTransform: "uppercase", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{serverName}</span><span style={{height: "18px", padding: "0 8px", borderRadius: r(4), background: draft.accent, fontSize: "9px", fontWeight: "700", display: "flex", alignItems: "center", flex: "none", color: "#FFF"}}>{"Copy IP"}</span></div></div>
                {b.tagline && <div style={{fontSize: "10px", color: "#C9C9D1", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{b.tagline}</div>}
                <div style={{display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "6px"}}>{[0, 1, 2].map((i) => <div key={i} style={{height: "44px", borderRadius: r(6), background: "#121214"}} />)}</div>
              </div>
            </div>}
            {view === "game" && <div style={{height: "260px", borderRadius: "10px", overflow: "hidden", position: "relative", fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontSize: "12px"}}>
              <img alt="" src={draft.banner} style={{position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "cover", filter: "brightness(.55)"}} />
              <div style={{position: "absolute", left: "10px", right: "10px", bottom: "10px", display: "flex", flexDirection: "column", gap: "2px"}}>
                {([[["[Playmn] ", "#55A0FF"], ["Welcome to ", "#AAAAAA"], [serverName, draft.accent], ["!", "#AAAAAA"]], [["[Playmn] ", "#55A0FF"], [`Rules: ${b.rules[0]?.title || "be kind"} · /report to tell staff`, "#AAAAAA"]], [["<Steve> ", "#FFFFFF"], ["gg", "#FFFFFF"]], [["[Playmn] ", "#55A0FF"], ["Your order is delivered in game.", "#55FF55"]]] as [string, string][][]).map((line, i) => (
                  <div key={i} style={{padding: "2px 6px", background: "rgba(0,0,0,.45)", textShadow: "1px 1px 0 #000", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{line.map(([t, c], j) => <span key={j} style={{color: c}}>{t}</span>)}</div>))}
              </div>
            </div>}
            {view === "discord" && <div style={{height: "260px", borderRadius: "10px", background: "#313338", padding: "14px", boxSizing: "border-box", display: "flex", gap: "10px", overflow: "hidden"}}>
              <span style={{width: "36px", height: "36px", borderRadius: "50%", background: "#5865F2", flex: "none", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "12px", fontWeight: "800", color: "#FFF"}}>{"P"}</span>
              <div style={{flex: "1", minWidth: "0"}}>
                <div style={{fontSize: "14px", fontWeight: "600", color: "#F2F3F5"}}>{"Playmn "}<span style={{fontSize: "10px", padding: "1px 4px", borderRadius: "3px", background: "#5865F2", color: "#FFF", verticalAlign: "middle"}}>{"APP"}</span></div>
                <div style={{marginTop: "6px", borderLeft: `4px solid ${draft.accent}`, borderRadius: "4px", background: "#2B2D31", padding: "10px 12px", display: "flex", flexDirection: "column", gap: "6px"}}>
                  <div style={{display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", color: "#F2F3F5", fontWeight: "600"}}>{logo(18)}{serverName}</div>
                  <div style={{fontSize: "14px", color: "#00A8FC", fontWeight: "600"}}>{"New store order: VIP"}</div>
                  <div style={{fontSize: "13px", color: "#DBDEE1"}}>{"Steve bought VIP · delivered in game"}</div>
                  <img alt="" src={draft.banner} style={{width: "100%", height: "70px", objectFit: "cover", borderRadius: "4px"}} />
                </div>
              </div>
            </div>}
            <div style={{fontSize: "13px", color: "#8E8E96"}}>{"Changes apply to your website after you publish. In-game and Discord show how your name and colour come across."}</div>
          </section>
        </div>
      </div>
    </div>
  );
}
