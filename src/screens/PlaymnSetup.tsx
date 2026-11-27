// New server setup: name, logo and accent, with a live preview. Built from the design's setup page (exact styles).
// Also edits an existing server when opened with ?server=<id>.
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { ACCENTS, GENRES, siteAddress, type OwnedServer } from "../data/owner";
import { api } from "../lib/api";
import { loginPath, useSession } from "../lib/session";

const STEPS = ["1 · Account", "2 · Server", "3 · Brand", "4 · Layout", "5 · Plugin"];
const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30);

/** Shrinks an uploaded logo to at most 128 × 128 PNG so it stays small. */
function shrink(file: File): Promise<{ url: string; w: number; h: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 128 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      const ctx = c.getContext("2d")!;
      ctx.imageSmoothingEnabled = scale < 1;
      ctx.drawImage(img, 0, 0, c.width, c.height);
      resolve({ url: c.toDataURL("image/png"), w: img.width, h: img.height });
      URL.revokeObjectURL(img.src);
    };
    img.onerror = () => reject(new Error("That file isn't an image."));
    img.src = URL.createObjectURL(file);
  });
}

export default function PlaymnSetup() {
  const { user, loaded } = useSession();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const editId = params.get("server");
  const file = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [accent, setAccent] = useState(ACCENTS[0]);
  const [tags, setTags] = useState<string[]>([]);
  const [description, setDescription] = useState("");
  const [logo, setLogo] = useState<{ url: string; label: string; size: string } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!editId || !user) return;
    api<{ server: OwnedServer }>(`/owner/servers/${editId}`).then(({ server }) => {
      setName(server.name); setAccent(server.accent); setTags(server.tags ?? []); setDescription(server.description ?? "");
      if (server.logo) setLogo({ url: server.logo, label: "Current logo", size: "" });
    }).catch(() => setError("Server not found."));
  }, [editId, user]);

  if (loaded && !user) return <Navigate to={loginPath()} replace />;
  const slug = slugify(name);

  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try {
      const r = await shrink(f);
      setLogo({ url: r.url, label: f.name, size: `${r.w} × ${r.h}` });
      setError("");
    } catch (err) { setError((err as Error).message); }
  };
  const submit = () => {
    if (name.trim().length < 2) { setError("Give your server a name."); return; }
    setBusy(true); setError("");
    const body = { name: name.trim(), accent, logo: logo?.url ?? null, tags, description: description.trim() };
    const req = editId
      ? api<{ server: OwnedServer }>(`/owner/servers/${editId}`, { method: "PATCH", body })
      : api<{ server: OwnedServer }>("/owner/servers", { body });
    req.then(({ server }) => navigate(editId ? "/owner" : `/owner/connect?server=${server.id}`))
      .catch((err: Error) => setError(err.message))
      .finally(() => setBusy(false));
  };

  return (
    <>
      <style>{"body{margin:0;background:#0A0A0B} a{color:#4F5BEA} a:hover{color:#FF6B6F} button{font-family:inherit}"}</style>
      <div style={{width: "100%", minHeight: "100vh", background: "#0A0A0B", fontFamily: "Inter, system-ui, sans-serif", color: "#EDEDEF", display: "flex", justifyContent: "center", padding: "48px 40px", boxSizing: "border-box"}}><div style={{width: "980px", maxWidth: "100%", display: "flex", flexDirection: "column", gap: "28px"}}>
        <div style={{display: "flex", alignItems: "center"}}><Link to="/owner" aria-label="Back to dashboard"><img src="/blob/110ea224620a157ccbdaa0699f45c570.png" alt="Playmn" style={{height: "26px", width: "auto", flex: "none", display: "block"}} /></Link><span style={{flex: "1"}} /><img src="/blob/b10fc9c45160663da0fe5cef7fd93fa4.png" alt="" width="32" height="32" style={{width: "32px", height: "32px", flex: "none", borderRadius: "4px", imageRendering: "pixelated"}} /></div>
        <div style={{display: "flex", gap: "10px"}}>{STEPS.map((label, i) => (
          <div key={label} style={{flex: "1", display: "flex", flexDirection: "column", gap: "8px"}}><span style={{height: "4px", borderRadius: "2px", background: i <= 2 ? "#4F5BEA" : "#222226"}} /><span style={{fontSize: "12px", color: i === 2 ? "#EDEDEF" : "#8E8E96"}}>{label}</span></div>
        ))}</div>
        <div className="setup-grid" style={{display: "grid", gridTemplateColumns: "1fr 400px", gap: "24px", alignItems: "start"}}>
          <form onSubmit={(e) => { e.preventDefault(); submit(); }} style={{padding: "28px", borderRadius: "16px", background: "#121214"}}><div style={{display: "flex", flexDirection: "column", gap: "22px"}}>
            <div><div style={{fontSize: "24px", fontWeight: "700", letterSpacing: "-0.02em"}}>{editId ? "Edit brand" : "Make it yours"}</div></div>
            <div style={{height: "120px", borderRadius: "12px", background: "#0A0A0B", border: "1px dashed #2A2A2F", display: "flex", alignItems: "center", gap: "16px", padding: "0 20px"}}>
              {logo ? <img src={logo.url} alt="Logo" width="64" height="64" style={{width: "64px", height: "64px", flex: "none", objectFit: "contain"}} /> : <span style={{width: "64px", height: "64px", borderRadius: "14px", background: accent, color: accent === "#EDEDEF" ? "#0A0A0B" : "#FFF", fontSize: "28px", fontWeight: "800", display: "flex", alignItems: "center", justifyContent: "center", flex: "none"}}>{(name.trim()[0] ?? "?").toUpperCase()}</span>}
              <div style={{flex: "1"}}><div style={{fontWeight: "500"}}>{logo ? logo.label : "No logo yet"}</div><div style={{marginTop: "3px", fontSize: "13px", color: "#8E8E96"}}>{logo ? logo.size : "PNG or JPG, square works best"}</div></div>
              <button type="button" onClick={() => file.current?.click()} style={{height: "38px", padding: "0 16px", borderRadius: "4px", border: "1px solid #2A2A2F", background: "#121214", color: "#EDEDEF", fontSize: "14px", cursor: "pointer"}}>{logo ? "Replace" : "Upload"}</button>
              <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={pick} />
            </div>
            <label style={{display: "flex", flexDirection: "column", gap: "8px"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{"Server name"}</span><input className="design-input" autoFocus value={name} maxLength={32} placeholder="Cubiq" onChange={(e) => setName(e.target.value)} style={{height: "44px", padding: "0 14px", borderRadius: "10px", background: "#0A0A0B", border: "1px solid #2A2A2F", display: "flex", alignItems: "center", fontSize: "14px", color: "#EDEDEF", fontFamily: "inherit", outline: "0"}} /></label>
            <div style={{display: "flex", flexDirection: "column", gap: "10px"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{"Accent colour"}</span><div role="radiogroup" aria-label="Accent colour" style={{display: "flex", gap: "12px"}}>{ACCENTS.map((c) => (
              <button key={c} type="button" role="radio" aria-checked={accent === c} aria-label={c} onClick={() => setAccent(c)} style={{width: "36px", height: "36px", borderRadius: "50%", background: c, boxShadow: `0 0 0 2px #121214, 0 0 0 ${accent === c ? 4 : 0}px ${c}`, border: "0", padding: "0", cursor: "pointer"}} />
            ))}</div></div>
            <div style={{display: "flex", flexDirection: "column", gap: "10px"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{`Genres · ${tags.length} / 3`}</span><div style={{display: "flex", flexWrap: "wrap", gap: "8px"}}>{GENRES.map((g) => {
              const on = tags.includes(g);
              return <button key={g} type="button" aria-pressed={on} disabled={!on && tags.length >= 3} onClick={() => setTags(on ? tags.filter((t) => t !== g) : [...tags, g])} style={{height: "38px", padding: "0 14px", borderRadius: "10px", fontSize: "14px", display: "flex", alignItems: "center", border: "0", cursor: !on && tags.length >= 3 ? "default" : "pointer", opacity: !on && tags.length >= 3 ? 0.4 : 1, background: on ? "#222226" : "#0A0A0B", boxShadow: on ? "inset 0 0 0 1px #4F5BEA" : "inset 0 0 0 1px #2A2A2F", color: on ? "#EDEDEF" : "#8E8E96"}}>{g}</button>;
            })}</div></div>
            <label style={{display: "flex", flexDirection: "column", gap: "8px"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{`About · ${description.length} / 300`}</span><textarea className="design-input" value={description} maxLength={300} rows={3} placeholder="What makes your server worth joining?" onChange={(e) => setDescription(e.target.value)} style={{padding: "12px 14px", borderRadius: "10px", background: "#0A0A0B", border: "1px solid #2A2A2F", fontSize: "14px", lineHeight: "1.5", color: "#EDEDEF", fontFamily: "inherit", outline: "0", resize: "vertical"}} /></label>
            {error && <div role="alert" style={{fontSize: "13px", color: "#FF8A5B"}}>{error}</div>}
            <div style={{display: "flex", justifyContent: "space-between", paddingTop: "6px"}}><Link style={{height: "44px", padding: "0 18px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "14px", fontWeight: "500", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "8px"}} to="/owner">{"Back"}</Link><button type="submit" disabled={busy} style={{height: "44px", padding: "0 18px", borderRadius: "10px", background: "#4F5BEA", color: "#FFF", fontSize: "14px", fontWeight: "600", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "8px", border: "0", cursor: "pointer", opacity: busy ? 0.6 : 1}}>{editId ? "Save" : "Continue"}</button></div>
          </div></form>
          <div style={{borderRadius: "16px", overflow: "hidden", background: "#121214"}}><div style={{position: "relative", height: "200px"}}><img src="/blob/7a8e310191519f54957ac5f25b177bbd.jpg" alt="" aria-hidden="true" style={{position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "cover", objectPosition: "center 60%"}} /><div style={{position: "absolute", inset: "0", background: "linear-gradient(90deg, rgba(10,10,11,.9), rgba(10,10,11,0))"}} /><div style={{position: "absolute", left: "22px", bottom: "22px", display: "flex", flexDirection: "column", gap: "10px"}}><div style={{display: "flex", alignItems: "center", gap: "10px"}}>{logo ? <img src={logo.url} alt="" width="36" height="36" style={{width: "36px", height: "36px", flex: "none", objectFit: "contain"}} /> : null}<span style={{fontSize: "24px", fontWeight: "800"}}>{(name.trim() || "Your server").toUpperCase()}</span></div><span style={{alignSelf: "flex-start", height: "30px", padding: "0 12px", borderRadius: "8px", background: accent, color: accent === "#EDEDEF" ? "#0A0A0B" : "#EDEDEF", fontSize: "12px", fontWeight: "600", display: "flex", alignItems: "center"}}>{"Copy IP"}</span></div></div><div style={{padding: "14px 18px", display: "flex", justifyContent: "space-between"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{slug ? siteAddress({ slug }) : "name.playmn.app"}</span></div></div>
        </div>
      </div></div>
    </>
  );
}
