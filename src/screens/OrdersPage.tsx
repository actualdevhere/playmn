// /orders: a player's store orders across servers. ?o=<id> opens one with the transfer details while it's unpaid.
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { api } from "../lib/api";
import { loginPath, useSession } from "../lib/session";

type Order = { id: string; number: string; item: string; mcName: string; amount: number; status: string; createdAt: number; paidAt: number | null; deliveredAt: number | null; server: string; slug: string };
type Bank = { bank: string; account: string; iban: string; holder: string };
const mnt = (n: number) => `₮${n.toLocaleString("en-US")}`;
const pill = (c: string): CSSProperties => ({height: "24px", padding: "0 10px", borderRadius: "12px", background: `${c}22`, color: c, fontSize: "12px", fontWeight: "600", display: "inline-flex", alignItems: "center", whiteSpace: "nowrap"});
const STATUS: Record<string, [string, string]> = { pending: ["Waiting for payment", "#FBBF24"], paid: ["Paid · delivering", "#4F5BEA"], delivered: ["Delivered", "#4ADE80"], cancelled: ["Cancelled", "#8E8E96"] };
const STEPS = ["Order placed", "Payment confirmed", "Delivered in game"];

function OrderDetail({ id, onChange }: { id: string; onChange: () => void }) {
  const [o, setO] = useState<{ order: Order; payTo: Bank | null } | null>(null);
  const [copied, setCopied] = useState("");
  const load = useCallback(() => api<{ order: Order; payTo: Bank | null }>(`/store/orders/${id}`).then(setO).catch(() => {}), [id]);
  useEffect(() => { load(); const t = setInterval(load, 10000); return () => clearInterval(t); }, [load]);
  if (!o) return <div style={{padding: "24px", borderRadius: "16px", background: "#121214", color: "#8E8E96"}}>{"Loading…"}</div>;
  const { order, payTo } = o;
  const step = order.status === "delivered" ? 3 : order.status === "paid" ? 2 : 1;
  const copy = (k: string, v: string) => { navigator.clipboard?.writeText(v).catch(() => {}); setCopied(k); setTimeout(() => setCopied(""), 1200); };
  return (
    <div className="page-enter" style={{padding: "24px", borderRadius: "16px", background: "#121214", display: "flex", flexDirection: "column", gap: "18px"}}>
      <div style={{display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap"}}>
        <div style={{flex: "1", minWidth: "200px"}}><div style={{fontSize: "20px", fontWeight: "800"}}>{order.item}</div><div style={{fontSize: "13px", color: "#8E8E96", marginTop: "2px"}}>{`${order.server} · for ${order.mcName} · #${order.number}`}</div></div>
        <span style={{fontSize: "22px", fontWeight: "800"}}>{mnt(order.amount)}</span>
      </div>
      {order.status !== "cancelled" && (
        <div style={{display: "flex", gap: "8px"}}>{STEPS.map((s, i) => (
          <div key={s} style={{flex: "1", display: "flex", flexDirection: "column", gap: "6px"}}>
            <div style={{height: "4px", borderRadius: "2px", background: i < step ? "#4ADE80" : "#222226"}} />
            <span style={{fontSize: "12px", color: i < step ? "#EDEDEF" : "#8E8E96"}}>{s}</span>
          </div>))}</div>
      )}
      {order.status === "pending" && payTo && <>
        <div style={{fontSize: "15px", fontWeight: "600"}}>{`Send ${mnt(order.amount)} to the server owner`}</div>
        <div className="form-2" style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px 16px"}}>
          {([["Bank", payTo.bank], ["Account holder", payTo.holder], ["Account number", payTo.account], ["IBAN", payTo.iban || "—"], ["Amount", mnt(order.amount)], ["Reference (put this in the transfer note)", order.number]] as const).map(([k, v]) => (
            <div key={k} style={{padding: "4px 0 4px 12px", boxShadow: "inset 1px 0 0 #222226"}}><div style={{fontSize: "12px", color: "#8E8E96"}}>{k}</div>
              <button type="button" title="Copy" onClick={() => copy(k, String(v))} style={{marginTop: "4px", padding: "0", border: "0", background: "transparent", color: copied === k ? "#4ADE80" : k.startsWith("Reference") ? "#93C5FD" : "#EDEDEF", fontSize: "15px", fontWeight: "600", cursor: "copy", fontFamily: k.startsWith("Account number") || k === "IBAN" || k.startsWith("Reference") ? "'JetBrains Mono', ui-monospace, monospace" : "inherit", textAlign: "left"}}>{copied === k ? "Copied" : v}</button></div>))}
        </div>
        <div style={{fontSize: "13px", color: "#8E8E96", lineHeight: "1.5"}}>{"Once the owner sees your transfer, they confirm it and your item is delivered the next time you're online. This page updates by itself."}</div>
        <button type="button" onClick={() => { if (confirm("Cancel this order?")) api(`/store/orders/${order.id}/cancel`, { method: "POST" }).then(() => { load(); onChange(); }); }} style={{alignSelf: "flex-start", height: "36px", padding: "0 14px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "13px", border: "0", cursor: "pointer", fontFamily: "inherit"}}>{"Cancel order"}</button>
      </>}
      {order.status === "paid" && <div style={{fontSize: "14px", color: "#C9C9D1"}}>{`Payment confirmed. Join ${order.server} as ${order.mcName} and it's delivered within a minute.`}</div>}
      {order.status === "delivered" && <div style={{fontSize: "14px", color: "#4ADE80"}}>{"Delivered in game. Enjoy!"}</div>}
    </div>
  );
}

export default function OrdersPage() {
  const { user, loaded } = useSession();
  const [params, setParams] = useSearchParams();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const load = useCallback(() => api<{ orders: Order[] }>("/store/orders").then((r) => setOrders(r.orders)).catch(() => setOrders([])), []);
  useEffect(() => { if (user) load(); }, [user, load]);
  if (loaded && !user) return <Navigate to={loginPath("/orders")} replace />;
  const sel = params.get("o") ?? orders?.find((o) => o.status === "pending")?.id ?? null;
  return (
    <div style={{display: "flex", flexDirection: "column", gap: "18px", paddingTop: "16px"}}>
      <h1 style={{margin: "0", fontSize: "34px", fontWeight: "800", letterSpacing: "-0.02em"}}>{"My orders"}</h1>
      <div className="server-cols" style={{display: "grid", gridTemplateColumns: "1fr 1.2fr", gap: "24px", alignItems: "start"}}>
        <div style={{display: "flex", flexDirection: "column", minWidth: "0"}}>
          {orders?.length === 0 && <div style={{padding: "14px 0", borderTop: "1px solid #222226", fontSize: "14px", color: "#8E8E96"}}>{"No orders yet. Server stores are on each server's Playmn page."}</div>}
          {orders?.map((o) => { const [t, c] = STATUS[o.status] ?? [o.status, "#8E8E96"]; const on = sel === o.id; return (
            <button key={o.id} type="button" onClick={() => setParams({ o: o.id })} style={{padding: "14px 16px", borderRadius: on ? "14px" : "0", background: on ? "#222226" : "transparent", borderTop: on ? "0" : "1px solid #222226", display: "flex", alignItems: "center", gap: "12px", border: "0", cursor: "pointer", textAlign: "left", color: "#EDEDEF", fontFamily: "inherit"}}>
              <div style={{flex: "1", minWidth: "0"}}><div style={{fontSize: "14px", fontWeight: "600"}}>{o.item}</div><div style={{fontSize: "12px", color: "#8E8E96"}}>{`${o.server} · ${mnt(o.amount)}`}</div></div>
              <span style={pill(c)}>{t}</span>
            </button>); })}
          {orders && orders.length > 0 && <Link to={`/server/${orders[0].slug}/store`} style={{marginTop: "12px", fontSize: "13px", color: "#8E8E96"}}>{`Back to ${orders[0].server} store`}</Link>}
        </div>
        {sel && <OrderDetail key={sel} id={sel} onChange={load} />}
      </div>
    </div>
  );
}
