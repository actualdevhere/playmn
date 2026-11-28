// A server's public store (/server/:slug/store): pick an item, enter your Minecraft name, pay the owner, get it in game.
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../lib/api";
import { loginPath, useSession } from "../lib/session";

type Item = { id: string; name: string; description: string; category: string; price: number; color: string };
type Data = { server: { name: string; slug: string; logo: string | null; accent: string }; items: Item[]; open: boolean };
const mnt = (n: number) => `₮${n.toLocaleString("en-US")}`;
const field: CSSProperties = {height: "48px", padding: "0 14px", borderRadius: "10px", background: "#0A0A0B", border: "1px solid #2A2A2F", fontSize: "15px", color: "#EDEDEF", fontFamily: "inherit", outline: "0", width: "100%", boxSizing: "border-box"};
const primary: CSSProperties = {height: "48px", padding: "0 20px", borderRadius: "10px", background: "#4F5BEA", color: "#FFF", fontSize: "15px", fontWeight: "600", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", border: "0", cursor: "pointer", fontFamily: "inherit"};

export default function StorePage() {
  const { slug = "" } = useParams();
  const { user } = useSession();
  const navigate = useNavigate();
  const [d, setD] = useState<Data | null>(null);
  const [missing, setMissing] = useState(false);
  const [cat, setCat] = useState("All");
  const [sel, setSel] = useState<Item | null>(null);
  const [mc, setMc] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => api<Data>(`/store/${slug}`).then(setD).catch(() => setMissing(true)), [slug]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (user && !mc) setMc(user.name); }, [user, mc]);

  if (missing) return <div style={{padding: "80px 0", textAlign: "center", color: "#8E8E96"}}>{"This store doesn't exist."}</div>;
  if (!d) return <div style={{height: "60vh"}} aria-busy="true" />;
  const cats = ["All", ...new Set(d.items.map((i) => i.category))];
  const shown = d.items.filter((i) => cat === "All" || i.category === cat);
  const buy = () => {
    if (!sel) return;
    if (!user) return navigate(loginPath(`/server/${slug}/store`));
    setErr(""); setBusy(true);
    api<{ id: string }>(`/store/${slug}/orders`, { body: { item: sel.id, mcName: mc } }).then((r) => navigate(`/orders?o=${r.id}`)).catch((e: Error) => { setErr(e.message); setBusy(false); });
  };

  return (
    <div style={{display: "flex", flexDirection: "column", gap: "28px", paddingTop: "16px"}}>
      <div style={{display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap"}}>
        {d.server.logo ? <img src={d.server.logo} alt="" width="56" height="56" style={{width: "56px", height: "56px", objectFit: "contain"}} /> : <span style={{width: "56px", height: "56px", borderRadius: "14px", background: d.server.accent, fontSize: "24px", fontWeight: "800", display: "flex", alignItems: "center", justifyContent: "center"}}>{d.server.name[0].toUpperCase()}</span>}
        <div style={{flex: "1", minWidth: "200px"}}><h1 style={{margin: "0", fontSize: "34px", fontWeight: "800", letterSpacing: "-0.02em"}}>{`${d.server.name} store`}</h1><div style={{fontSize: "14px", color: "#8E8E96", marginTop: "4px"}}>{"Ranks and items, delivered in game the next time you're online."}</div></div>
        <Link to={`/server/${slug}`} style={{height: "44px", padding: "0 18px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "14px", display: "inline-flex", alignItems: "center"}}>{"Server page"}</Link>
        {user && <Link to="/orders" style={{height: "44px", padding: "0 18px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "14px", display: "inline-flex", alignItems: "center"}}>{"My orders"}</Link>}
      </div>
      {!d.open && <div style={{padding: "14px 18px", borderRadius: "12px", background: "#19191C", fontSize: "14px", color: "#8E8E96"}}>{"This store isn't taking orders yet."}</div>}
      {d.items.length === 0 ? <div style={{padding: "40px 0", textAlign: "center", color: "#8E8E96", fontSize: "14px"}}>{"Nothing for sale yet."}</div> : <>
        {cats.length > 2 && <div role="tablist" style={{display: "flex", gap: "6px", flexWrap: "wrap"}}>{cats.map((c) => (
          <button key={c} type="button" role="tab" aria-selected={cat === c} onClick={() => setCat(c)} style={{height: "38px", padding: "0 14px", borderRadius: "10px", fontSize: "14px", border: "0", cursor: "pointer", fontFamily: "inherit", background: cat === c ? "#222226" : "#121214", color: cat === c ? "#EDEDEF" : "#8E8E96"}}>{c}</button>))}</div>}
        <div className="server-cols" style={{display: "grid", gridTemplateColumns: "1fr 380px", gap: "24px", alignItems: "start"}}>
          <div style={{display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: "14px", minWidth: "0"}}>
            {shown.map((i) => { const on = sel?.id === i.id; return (
              <button key={i.id} type="button" aria-pressed={on} disabled={!d.open} onClick={() => { setSel(i); setErr(""); }}
                style={{padding: "20px", borderRadius: "16px", border: "0", textAlign: "left", cursor: d.open ? "pointer" : "default", fontFamily: "inherit", color: "#EDEDEF", display: "flex", flexDirection: "column", gap: "10px", minHeight: "170px",
                  background: `linear-gradient(160deg, ${i.color}26, #121214 55%)`, boxShadow: on ? `inset 0 0 0 2px ${i.color}` : "inset 0 0 0 1px #222226", transition: "box-shadow .15s, transform .15s", transform: on ? "translateY(-2px)" : "none"}}>
                <span style={{fontSize: "12px", color: "#8E8E96"}}>{i.category}</span>
                <span style={{fontSize: "22px", fontWeight: "800", color: i.color}}>{i.name}</span>
                <span style={{flex: "1", fontSize: "13px", color: "#C9C9D1", lineHeight: "1.5"}}>{i.description}</span>
                <span style={{fontSize: "20px", fontWeight: "800"}}>{mnt(i.price)}</span>
              </button>); })}
          </div>
          <div className="side-col" style={{position: "sticky", top: "88px", padding: "24px", borderRadius: "16px", background: "#121214", display: "flex", flexDirection: "column", gap: "14px"}}>
            {sel ? <>
              <div style={{fontSize: "13px", color: "#8E8E96"}}>{"You're buying"}</div>
              <div style={{display: "flex", alignItems: "baseline", gap: "10px"}}><span style={{flex: "1", fontSize: "22px", fontWeight: "800", color: sel.color}}>{sel.name}</span><span style={{fontSize: "20px", fontWeight: "800"}}>{mnt(sel.price)}</span></div>
              <label style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{"Minecraft name to deliver to"}</span>
                <div style={{display: "flex", alignItems: "center", gap: "10px"}}>
                  <img src={`https://mc-heads.net/avatar/${encodeURIComponent(mc || "Steve")}/40`} alt="" width="40" height="40" onError={(e) => { e.currentTarget.src = "/blob/b10fc9c45160663da0fe5cef7fd93fa4.png"; }} style={{width: "40px", height: "40px", borderRadius: "6px", imageRendering: "pixelated", flex: "none"}} />
                  <input className="design-input" value={mc} maxLength={16} placeholder="Steve" onChange={(e) => setMc(e.target.value.replace(/[^\w]/g, ""))} style={field} />
                </div></label>
              <button type="button" onClick={buy} disabled={busy || !mc} style={{...primary, opacity: busy || !mc ? 0.6 : 1}}>{user ? (busy ? "Placing order…" : "Buy") : "Log in to buy"}</button>
              {err && <div role="alert" style={{fontSize: "13px", color: "#FF8A5B"}}>{err}</div>}
              <div style={{fontSize: "12px", color: "#8E8E96", lineHeight: "1.5"}}>{"Next you'll see where to send the money. The server owner confirms it and you get your item in game."}</div>
            </> : <div style={{fontSize: "14px", color: "#8E8E96", padding: "20px 0", textAlign: "center"}}>{"Pick something to buy."}</div>}
          </div>
        </div>
      </>}
    </div>
  );
}
