// Owner dashboard: the server's Playmn store. Items with in-game commands, orders to confirm, monthly sales.
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { Link, Navigate } from "react-router-dom";
import { Select } from "../components/select";
import { listServers, type OwnedServer } from "../data/owner";
import { api } from "../lib/api";
import { avatar } from "../lib/avatar";
import { loginPath, useSession } from "../lib/session";

type Item = { id: string; name: string; description: string; category: string; price: number; color: string; active: boolean; commands: string[] };
type Order = { id: string; number: string; item: string; mcName: string; amount: number; fee: number; status: string; createdAt: number; paidAt: number | null; deliveredAt: number | null };
type Data = { items: Item[]; orders: Order[]; sales: { n: number; total: number; fees: number }; categories: string[]; payout: boolean };
type Form = { id?: string; name: string; description: string; category: string; price: string; color: string; commands: string; active: boolean };

const mnt = (n: number) => `₮${n.toLocaleString("en-US")}`;
const COLORS = ["#4F5BEA", "#4ADE80", "#F59E0B", "#EF4444", "#8B5CF6", "#06B6D4", "#EDEDEF"];
const card: CSSProperties = {padding: "24px", borderRadius: "16px", background: "#121214"};
const field: CSSProperties = {height: "44px", padding: "0 14px", borderRadius: "10px", background: "#0A0A0B", border: "1px solid #2A2A2F", fontSize: "14px", color: "#EDEDEF", fontFamily: "inherit", outline: "0", width: "100%", boxSizing: "border-box"};
const btn: CSSProperties = {height: "44px", padding: "0 18px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "14px", fontWeight: "500", display: "inline-flex", alignItems: "center", gap: "8px", border: "0", cursor: "pointer", fontFamily: "inherit", textDecoration: "none"};
const primary: CSSProperties = {...btn, background: "#4F5BEA", color: "#FFF", fontWeight: "600"};
const small: CSSProperties = {...btn, height: "32px", padding: "0 12px", fontSize: "13px"};
const pill = (c: string): CSSProperties => ({height: "24px", padding: "0 10px", borderRadius: "12px", background: `${c}22`, color: c, fontSize: "12px", fontWeight: "600", display: "inline-flex", alignItems: "center", whiteSpace: "nowrap"});
const STATUS: Record<string, [string, string]> = { pending: ["Waiting for transfer", "#FBBF24"], paid: ["Paid · delivering", "#4F5BEA"], delivered: ["Delivered", "#4ADE80"], cancelled: ["Cancelled", "#8E8E96"] };
const blank = (): Form => ({ name: "", description: "", category: "Ranks", price: "", color: COLORS[0], commands: "lp user {player} parent add vip", active: true });
const ago = (t: number) => { const m = Math.round((Date.now() - t) / 60000); return m < 60 ? `${Math.max(1, m)}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`; };

export default function OwnerStore() {
  const { user, loaded } = useSession();
  const [servers, setServers] = useState<OwnedServer[] | null>(null);
  const [sid, setSid] = useState("");
  const [d, setD] = useState<Data | null>(null);
  const [f, setF] = useState<Form | null>(null);
  const [tab, setTab] = useState<"orders" | "items">("orders");
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const load = useCallback(() => { if (sid) api<Data>(`/owner/store?server=${sid}`).then(setD).catch(() => {}); }, [sid]);
  useEffect(() => { if (user) listServers().then((s) => { setServers(s); setSid((x) => x || s[0]?.id || ""); }).catch(() => setServers([])); }, [user]);
  useEffect(() => { setD(null); load(); }, [load]);
  if (loaded && !user) return <Navigate to={loginPath()} replace />;

  const server = servers?.find((s) => s.id === sid);
  const save = () => {
    if (!f) return;
    setMsg(null);
    const body = { ...f, price: Number(f.price), commands: f.commands.split("\n").map((c) => c.trim()).filter(Boolean) };
    (f.id ? api(`/owner/store/items/${f.id}?server=${sid}`, { method: "PATCH", body }) : api(`/owner/store/items?server=${sid}`, { body }))
      .then(() => { setMsg({ text: f.id ? "Item saved." : `${f.name} is on sale.`, ok: true }); setF(null); load(); })
      .catch((e: Error) => setMsg({ text: e.message, ok: false }));
  };
  const remove = (i: Item) => { if (confirm(`Delete ${i.name}?`)) api(`/owner/store/items/${i.id}`, { method: "DELETE" }).then(() => { setF(null); load(); }).catch(() => {}); };
  const setOrder = (o: Order, status: string, ask?: string) => { if (ask && !confirm(ask)) return; api(`/owner/store/orders/${o.id}`, { method: "PATCH", body: { status } }).then(load).catch((e: Error) => setMsg({ text: e.message, ok: false })); };
  const pending = d?.orders.filter((o) => o.status === "pending").length ?? 0;
  const me = avatar(user?.avatar);

  return (
    <main style={{flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "18px", padding: "8px 8px 0"}}>
      <div style={{display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap"}}>
        <div style={{flex: "1", fontSize: "26px", fontWeight: "700", letterSpacing: "-0.02em", minWidth: "160px"}}>{"Store"}</div>
        {servers && servers.length > 1 && <Select aria-label="Server" value={sid} onChange={setSid} options={servers.map((s) => ({ value: s.id, label: s.name }))} style={{...field, height: "40px", width: "200px"}} />}
        {server && <Link to={`/server/${server.slug}/store`} style={btn}>{"View store"}</Link>}
        <img src={me.src} alt="" width="36" height="36" style={{width: "36px", height: "36px", flex: "none", borderRadius: "4px", ...me.style}} />
      </div>
      {servers && servers.length === 0 ? (
        <div style={{...card, display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap"}}><span style={{flex: "1", fontSize: "14px", color: "#8E8E96"}}>Add a server first, then sell ranks and items here.</span><Link to="/setup" style={primary}>Add your server</Link></div>
      ) : <>
        {d && !d.payout && (
          <div style={{padding: "14px 18px", borderRadius: "12px", background: "#FBBF2414", boxShadow: "inset 0 0 0 1px #FBBF2444", display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap", fontSize: "14px"}}>
            <span style={{flex: "1", minWidth: "200px"}}>{"Your store is closed until you add a payout account: that's where players send the money."}</span><Link to="/owner/billing" style={{...small, background: "#FBBF24", color: "#0A0A0B", fontWeight: "600"}}>{"Add bank account"}</Link>
          </div>
        )}
        <div className="server-stats" style={{display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "14px"}}>
          {([["Sales · this month", d ? mnt(d.sales.total) : "…", d ? `${d.sales.n} orders` : ""], ["Waiting for you", String(pending), "confirm transfers"], ["Items on sale", d ? String(d.items.filter((i) => i.active).length) : "…", d ? `${d.items.length} total` : ""], ["Playmn fee", d ? mnt(d.sales.fees) : "…", "this month, by plan"]] as const).map(([k, v, sub]) => (
            <div key={k} style={{padding: "20px 0 0", borderTop: "1px solid #19191C"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{k}</span><div style={{marginTop: "10px", fontSize: "28px", fontWeight: "700"}}>{v}</div><div style={{marginTop: "6px", fontSize: "13px", color: "#8E8E96"}}>{sub}</div></div>))}
        </div>
        <div style={{display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap"}}>
          <div role="tablist" style={{display: "flex", gap: "4px", padding: "4px", borderRadius: "10px", background: "#121214"}}>
            {([["orders", `Orders${pending ? ` · ${pending}` : ""}`], ["items", "Items"]] as const).map(([k, t]) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} style={{height: "34px", padding: "0 14px", borderRadius: "8px", fontSize: "14px", border: "0", cursor: "pointer", fontFamily: "inherit", background: tab === k ? "#222226" : "transparent", color: tab === k ? "#EDEDEF" : "#8E8E96"}}>{t}</button>))}
          </div>
          <span style={{flex: "1"}} />
          {tab === "items" && !f && <button type="button" onClick={() => { setF(blank()); setMsg(null); }} style={primary}>{"+ New item"}</button>}
        </div>
        {msg && <div role="status" style={{fontSize: "13px", color: msg.ok ? "#4ADE80" : "#FF8A5B"}}>{msg.text}</div>}

        {tab === "orders" && (
          <div style={{borderRadius: "16px", background: "#121214", overflowX: "auto"}}>
            <div style={{minWidth: "720px"}}>
              <div style={{height: "44px", padding: "0 20px", display: "grid", gridTemplateColumns: "0.8fr 1.3fr 1fr 0.8fr 1.1fr 210px", alignItems: "center", fontSize: "12px", color: "#8E8E96"}}><span>{"Order"}</span><span>{"Item"}</span><span>{"Player"}</span><span>{"Amount"}</span><span>{"Status"}</span><span /></div>
              {d && d.orders.length === 0 && <div style={{padding: "20px", borderTop: "1px solid #19191C", fontSize: "14px", color: "#8E8E96"}}>{"No orders yet. Share your store link with your players."}</div>}
              {d?.orders.map((o) => { const [t, c] = STATUS[o.status] ?? [o.status, "#8E8E96"]; return (
                <div key={o.id} style={{minHeight: "60px", padding: "8px 20px", display: "grid", gridTemplateColumns: "0.8fr 1.3fr 1fr 0.8fr 1.1fr 210px", alignItems: "center", gap: "8px", fontSize: "14px", borderTop: "1px solid #19191C"}}>
                  <span><div style={{fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontSize: "13px"}}>{`#${o.number}`}</div><div style={{fontSize: "12px", color: "#8E8E96"}}>{ago(o.createdAt)}</div></span>
                  <span>{o.item}</span>
                  <span style={{display: "flex", alignItems: "center", gap: "8px"}}><img src={`https://mc-heads.net/avatar/${encodeURIComponent(o.mcName)}/24`} alt="" width="24" height="24" onError={(e) => { e.currentTarget.src = "/blob/b10fc9c45160663da0fe5cef7fd93fa4.png"; }} style={{width: "24px", height: "24px", borderRadius: "4px", imageRendering: "pixelated"}} />{o.mcName}</span>
                  <span>{mnt(o.amount)}</span>
                  <span><span style={pill(c)}>{t}</span></span>
                  <span style={{display: "flex", gap: "6px", justifyContent: "flex-end"}}>
                    {o.status === "pending" && <>
                      <button type="button" onClick={() => setOrder(o, "cancelled", `Cancel #${o.number}?`)} style={small}>{"Cancel"}</button>
                      <button type="button" onClick={() => setOrder(o, "paid", `Did ${mnt(o.amount)} with reference ${o.number} reach your account?`)} style={{...small, background: "#4F5BEA", color: "#FFF", fontWeight: "600"}}>{"Mark paid"}</button>
                    </>}
                    {o.status === "delivered" && <button type="button" onClick={() => setOrder(o, "redeliver", `Run the commands for ${o.mcName} again?`)} style={small}>{"Deliver again"}</button>}
                  </span>
                </div>); })}
            </div>
          </div>
        )}

        {tab === "items" && (
          <div className="server-cols" style={{display: "grid", gridTemplateColumns: f ? "1fr 400px" : "1fr", gap: "16px", alignItems: "start"}}>
            <div className="card-grid" style={{display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: "12px", minWidth: "0"}}>
              {d && d.items.length === 0 && !f && <div style={{...card, gridColumn: "1 / -1", fontSize: "14px", color: "#8E8E96"}}>{"No items yet. Add your first rank or kit."}</div>}
              {d?.items.map((i) => (
                <button key={i.id} type="button" onClick={() => { setF({ id: i.id, name: i.name, description: i.description, category: i.category, price: String(i.price), color: i.color, commands: i.commands.join("\n"), active: i.active }); setMsg(null); }}
                  style={{padding: "18px", borderRadius: "14px", background: "#121214", border: "0", textAlign: "left", color: "#EDEDEF", cursor: "pointer", fontFamily: "inherit", display: "flex", flexDirection: "column", gap: "8px", boxShadow: f?.id === i.id ? "inset 0 0 0 2px #4F5BEA" : `inset 3px 0 0 ${i.color}`, opacity: i.active ? 1 : 0.5}}>
                  <div style={{display: "flex", alignItems: "center", gap: "8px"}}><span style={{flex: "1", fontSize: "16px", fontWeight: "700", color: i.color}}>{i.name}</span>{!i.active && <span style={pill("#8E8E96")}>{"Hidden"}</span>}</div>
                  <div style={{fontSize: "12px", color: "#8E8E96"}}>{i.category}</div>
                  <div style={{fontSize: "20px", fontWeight: "800"}}>{mnt(i.price)}</div>
                  <div style={{fontSize: "12px", color: "#8E8E96", fontFamily: "'JetBrains Mono', ui-monospace, monospace", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{`/${i.commands[0]}${i.commands.length > 1 ? ` +${i.commands.length - 1}` : ""}`}</div>
                </button>))}
            </div>
            {f && (
              <form onSubmit={(e) => { e.preventDefault(); save(); }} className="page-enter" style={{...card, display: "flex", flexDirection: "column", gap: "14px", minWidth: "0"}}>
                <div style={{display: "flex", alignItems: "center"}}><span style={{flex: "1", fontSize: "18px", fontWeight: "700"}}>{f.id ? "Edit item" : "New item"}</span><button type="button" onClick={() => setF(null)} aria-label="Close" style={{...small, width: "32px", padding: "0", justifyContent: "center"}}>{"×"}</button></div>
                <label style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{"Name"}</span><input className="design-input" value={f.name} maxLength={40} placeholder="VIP" onChange={(e) => setF({ ...f, name: e.target.value })} style={field} /></label>
                <div className="form-2" style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px"}}>
                  <label style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{"Price (₮)"}</span><input className="design-input" type="number" inputMode="numeric" min={100} value={f.price} placeholder="15000" onChange={(e) => setF({ ...f, price: e.target.value })} style={field} /></label>
                  <label style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{"Category"}</span><Select aria-label="Category" value={f.category} onChange={(v) => setF({ ...f, category: v })} options={d?.categories ?? []} style={field} /></label>
                </div>
                <label style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{"Description"}</span><input className="design-input" value={f.description} maxLength={200} placeholder="/fly, colored name, 2 homes" onChange={(e) => setF({ ...f, description: e.target.value })} style={field} /></label>
                <div style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{"Color"}</span>
                  <div style={{display: "flex", gap: "8px"}}>{COLORS.map((c) => <button key={c} type="button" aria-label={c} aria-pressed={f.color === c} onClick={() => setF({ ...f, color: c })} style={{width: "28px", height: "28px", borderRadius: "50%", background: c, border: "0", cursor: "pointer", boxShadow: f.color === c ? "0 0 0 2px #0A0A0B, 0 0 0 4px #EDEDEF" : "none"}} />)}</div></div>
                <label style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{"Commands (one per line, run from console)"}</span>
                  <textarea className="design-input" rows={4} value={f.commands} onChange={(e) => setF({ ...f, commands: e.target.value })} style={{...field, height: "auto", padding: "12px 14px", fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontSize: "13px", resize: "vertical", lineHeight: "1.6"}} />
                  <span style={{fontSize: "12px", color: "#8E8E96"}}>{"{player} becomes the buyer's name. Runs when they're online, via the Playmn plugin 0.4.0+."}</span></label>
                <label style={{display: "flex", alignItems: "center", gap: "10px", fontSize: "14px"}}><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} style={{width: "18px", height: "18px", accentColor: "#4F5BEA"}} />{"On sale"}</label>
                <div style={{display: "flex", gap: "8px", justifyContent: "flex-end"}}>{f.id && <button type="button" onClick={() => remove(d!.items.find((x) => x.id === f.id)!)} style={{...btn, color: "#FF8A5B", marginRight: "auto"}}>{"Delete"}</button>}<button type="submit" style={primary}>{f.id ? "Save" : "Add item"}</button></div>
              </form>
            )}
          </div>
        )}
      </>}
    </main>
  );
}
