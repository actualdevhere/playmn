// Owner dashboard: branding for the server's own website (/s/<slug>). Built from the design's Branding board.
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { Navigate } from "react-router-dom";
import { NoServer, OwnerHeader, SettingRow, Switch, ownerField, useOwnerServer } from "../components/owner-kit";
import { api } from "../lib/api";
import { loginPath, useSession } from "../lib/session";

type Brand = { tagline: string; discord: string; website: string; bedrockPort: number | null; footer: string; rounded: boolean; rules: { title: string; text: string }[]; punishments: { when: string; what: string }[] };
type Data = { brand: Brand; banner: string; presets: string[]; accent: string; logo: string | null; description: string; address: string; slug: string };
const field: CSSProperties = {...ownerField, height: "42px", width: "100%"};
const card: CSSProperties = {padding: "22px", borderRadius: "16px", background: "#121214", display: "flex", flexDirection: "column", gap: "14px"};
const label: CSSProperties = {fontSize: "13px", color: "#8E8E96"};
const SWATCHES = ["#4F5BEA", "#4ADE80", "#F59E0B", "#EF4444", "#8B5CF6", "#06B6D4", "#EC4899", "#EDEDEF"];
const small: CSSProperties = {height: "34px", padding: "0 12px", borderRadius: "8px", background: "#19191C", color: "#EDEDEF", fontSize: "13px", border: "0", cursor: "pointer", fontFamily: "inherit"};

/** Reads an image file, scales it down to fit maxW×maxH and returns a JPEG/PNG data URL. */
function readImage(file: File, maxW: number, maxH: number, png = false): Promise<string> {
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

/** The Branding page of a server's admin panel (/s/<slug>/admin/branding). */
export function BrandingEditor({ serverId, serverName }: { serverId: string; serverName: string }) {
  const sid = serverId;
  const server = { name: serverName };
  const [d, setD] = useState<Data | null>(null);
  const [draft, setDraft] = useState<Data | null>(null);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const load = useCallback(() => { if (sid) api<Data>(`/owner/branding?server=${sid}`).then((x) => { setD(x); setDraft(x); }).catch(() => {}); }, [sid]);
  useEffect(() => { setD(null); setDraft(null); load(); }, [load]);
  const set = (p: Partial<Data>) => setDraft((o) => (o ? { ...o, ...p } : o));
  const setBrand = (p: Partial<Brand>) => setDraft((o) => (o ? { ...o, brand: { ...o.brand, ...p } } : o));
  const changes = d && draft ? JSON.stringify(d) !== JSON.stringify(draft) : false;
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
  const b = draft?.brand;

  return (
    <main style={{flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "18px", padding: "8px 8px 0"}}>
      <OwnerHeader title="Branding" servers={null} sid={sid} setSid={() => {}} extra={draft && <>
        {changes && <span style={{fontSize: "13px", color: "#FBBF24"}}>{"Unsaved changes"}</span>}
        {changes && <button type="button" onClick={() => setDraft(d)} style={{...small, height: "40px"}}>{"Discard"}</button>}
        <a href={`/s/${draft.slug}`} target="_blank" rel="noopener noreferrer" style={{...small, height: "40px", display: "inline-flex", alignItems: "center", textDecoration: "none"}}>{"View site ↗"}</a>
        <button type="button" disabled={!changes} onClick={publish} style={{...small, height: "40px", background: "#4F5BEA", color: "#FFF", fontWeight: "600", opacity: changes ? 1 : 0.5}}>{"Publish brand"}</button>
      </>} />
      {msg && <div role="status" style={{fontSize: "13px", color: msg.ok ? "#4ADE80" : "#FF8A5B"}}>{msg.text}</div>}
      {draft && b && (
      <div className="server-cols" style={{display: "grid", gridTemplateColumns: "1fr 400px", gap: "20px", alignItems: "start"}}>
        <div style={{display: "flex", flexDirection: "column", gap: "16px", minWidth: "0"}}>
          <div style={card}>
            <div style={{fontSize: "16px", fontWeight: "600"}}>{"Identity"}</div>
            <div className="form-2" style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px"}}>
              <label style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={label}>{"Server name"}</span><input className="design-input" value={server?.name ?? ""} disabled style={{...field, opacity: 0.7}} /></label>
              <label style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={label}>{"Short tagline"}</span><input className="design-input" value={b.tagline} maxLength={80} placeholder="Vanilla semi-anarchy with an economy" onChange={(e) => setBrand({ tagline: e.target.value })} style={field} /></label>
            </div>
            <label style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={label}>{"About"}</span><textarea className="design-input" rows={3} value={draft.description} maxLength={300} onChange={(e) => set({ description: e.target.value })} style={{...field, height: "auto", padding: "10px 12px", resize: "vertical", lineHeight: "1.5"}} /></label>
            <div style={{display: "flex", alignItems: "center", gap: "12px"}}>
              {draft.logo ? <img src={draft.logo} alt="" width="44" height="44" style={{objectFit: "contain"}} /> : <span style={{width: "44px", height: "44px", borderRadius: "10px", background: draft.accent, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "800"}}>{server?.name[0]}</span>}
              <span style={{flex: "1", fontSize: "13px", color: "#8E8E96"}}>{"Logo · square PNG works best"}</span>
              {draft.logo && <button type="button" onClick={() => set({ logo: null })} style={small}>{"Remove"}</button>}
              <button type="button" onClick={() => upload("logo")} style={small}>{draft.logo ? "Replace" : "Upload"}</button>
            </div>
          </div>
          <div style={card}>
            <div style={{fontSize: "16px", fontWeight: "600"}}>{"Colours & look"}</div>
            <div style={{display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap"}}>
              {SWATCHES.map((c) => <button key={c} type="button" aria-label={c} aria-pressed={draft.accent === c} onClick={() => set({ accent: c })} style={{width: "30px", height: "30px", borderRadius: "50%", background: c, border: "0", cursor: "pointer", boxShadow: draft.accent.toUpperCase() === c ? "0 0 0 2px #121214, 0 0 0 4px #EDEDEF" : "none"}} />)}
              <label style={{display: "flex", alignItems: "center", gap: "8px", marginLeft: "8px", fontSize: "13px", color: "#8E8E96"}}><input type="color" value={draft.accent} onChange={(e) => set({ accent: e.target.value.toUpperCase() })} style={{width: "34px", height: "34px", border: "0", background: "transparent", padding: "0"}} />{draft.accent}</label>
            </div>
            <SettingRow title="Rounded panels" hint="Off = sharper corners"><Switch label="Rounded panels" on={b.rounded} onChange={(v) => setBrand({ rounded: v })} /></SettingRow>
          </div>
          <div style={card}>
            <div style={{fontSize: "16px", fontWeight: "600"}}>{"Home banner"}</div>
            <div style={{display: "flex", gap: "10px", flexWrap: "wrap"}}>
              {draft.presets.map((p) => <button key={p} type="button" onClick={() => set({ banner: p })} style={{width: "140px", height: "76px", borderRadius: "10px", border: "0", padding: "0", cursor: "pointer", overflow: "hidden", boxShadow: draft.banner === p ? "0 0 0 2px #4F5BEA" : "inset 0 0 0 1px #2A2A2F"}}><img src={p} alt="" style={{width: "100%", height: "100%", objectFit: "cover"}} /></button>)}
              <button type="button" onClick={() => upload("banner")} style={{width: "140px", height: "76px", borderRadius: "10px", border: "1px dashed #2A2A2F", background: "#0A0A0B", color: "#8E8E96", cursor: "pointer", fontFamily: "inherit", fontSize: "13px"}}>{"Upload your own"}</button>
            </div>
            <span style={{fontSize: "12px", color: "#8E8E96"}}>{"Best size 1600 × 900. Darkened automatically so text stays readable."}</span>
          </div>
          <div style={card}>
            <div style={{fontSize: "16px", fontWeight: "600"}}>{"Server & links"}</div>
            <div className="form-2" style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px"}}>
              <label style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={label}>{"Server IP"}</span><input className="design-input" value={draft.address} onChange={(e) => set({ address: e.target.value })} style={field} /></label>
              <label style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={label}>{"Bedrock port"}</span><input className="design-input" type="number" value={b.bedrockPort ?? ""} placeholder="19132 (leave empty if Java only)" onChange={(e) => setBrand({ bedrockPort: e.target.value ? Number(e.target.value) : null })} style={field} /></label>
              <label style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={label}>{"Discord invite"}</span><input className="design-input" value={b.discord} placeholder="discord.gg/yourserver" onChange={(e) => setBrand({ discord: e.target.value })} style={field} /></label>
              <label style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={label}>{"Website"}</span><input className="design-input" value={b.website} placeholder="yourserver.mn" onChange={(e) => setBrand({ website: e.target.value })} style={field} /></label>
            </div>
            <label style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={label}>{"Footer text"}</span><input className="design-input" value={b.footer} maxLength={120} placeholder={`© ${new Date().getFullYear()} ${server?.name ?? ""}`} onChange={(e) => setBrand({ footer: e.target.value })} style={field} /></label>
          </div>
          <div style={card}>
            <div style={{display: "flex", alignItems: "center"}}><span style={{flex: "1", fontSize: "16px", fontWeight: "600"}}>{"Rules"}</span><button type="button" onClick={() => setBrand({ rules: [...b.rules, { title: "", text: "" }] })} style={small}>{"+ Add rule"}</button></div>
            {b.rules.map((x, i) => (
              <div key={i} style={{display: "flex", gap: "8px", alignItems: "flex-start"}}>
                <span style={{width: "26px", paddingTop: "12px", fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontSize: "12px", color: draft.accent}}>{String(i + 1).padStart(2, "0")}</span>
                <div style={{flex: "1", display: "flex", flexDirection: "column", gap: "6px"}}>
                  <input className="design-input" aria-label={`Rule ${i + 1}`} value={x.title} maxLength={60} placeholder="Rule" onChange={(e) => setBrand({ rules: b.rules.map((y, j) => (j === i ? { ...y, title: e.target.value } : y)) })} style={field} />
                  <input className="design-input" aria-label={`Rule ${i + 1} details`} value={x.text} maxLength={240} placeholder="Details (optional)" onChange={(e) => setBrand({ rules: b.rules.map((y, j) => (j === i ? { ...y, text: e.target.value } : y)) })} style={{...field, height: "36px", fontSize: "13px"}} />
                </div>
                <button type="button" aria-label={`Remove rule ${i + 1}`} onClick={() => setBrand({ rules: b.rules.filter((_, j) => j !== i) })} style={{...small, width: "34px", padding: "0", marginTop: "4px"}}>{"×"}</button>
              </div>))}
          </div>
        </div>
        <div className="side-col" style={{position: "sticky", top: "16px", minWidth: "0"}}>
          <div style={{fontSize: "13px", color: "#8E8E96", marginBottom: "10px"}}>{"Live preview"}</div>
          <div style={{borderRadius: b.rounded ? "16px" : "4px", overflow: "hidden", background: "#0A0A0B", boxShadow: "0 0 0 1px #222226"}}>
            <div style={{position: "relative", height: "200px", display: "flex", alignItems: "flex-end", padding: "16px"}}>
              <img src={draft.banner} alt="" style={{position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "cover"}} />
              <div style={{position: "absolute", inset: "0", background: "linear-gradient(0deg, rgba(10,10,11,.95), rgba(10,10,11,.2) 70%)"}} />
              <div style={{position: "relative", flex: "1"}}>
                <div style={{display: "flex", alignItems: "center", gap: "8px"}}>{draft.logo && <img src={draft.logo} alt="" width="28" height="28" style={{objectFit: "contain"}} />}<span style={{fontSize: "26px", fontWeight: "900", textTransform: "uppercase", letterSpacing: "-0.02em"}}>{server?.name}</span></div>
                {b.tagline && <div style={{fontSize: "12px", color: "#C9C9D1", marginTop: "4px"}}>{b.tagline}</div>}
              </div>
            </div>
            <div style={{padding: "14px 16px", display: "flex", alignItems: "center", gap: "10px"}}>
              <span style={{flex: "1", fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontSize: "12px", overflow: "hidden", textOverflow: "ellipsis"}}>{draft.address}</span>
              <span style={{height: "32px", padding: "0 12px", borderRadius: b.rounded ? "8px" : "3px", background: draft.accent, color: "#FFF", fontSize: "12px", fontWeight: "600", display: "inline-flex", alignItems: "center"}}>{"Copy IP"}</span>
            </div>
          </div>
          <div style={{marginTop: "10px", fontSize: "12px", color: "#8E8E96"}}>{`Your site: playmn.app/s/${draft.slug}. Changes apply after you publish.`}</div>
        </div>
      </div>)}
    </main>
  );
}
