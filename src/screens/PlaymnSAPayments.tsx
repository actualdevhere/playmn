// Super-admin payments: Pro invoices (confirm bank transfers), revenue, owners' payout accounts. Design's Payments styles.
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { avatar } from "../lib/avatar";
import { useSession } from "../lib/session";
import { mnt } from "./PlaymnBilling";

type Invoice = { id: string; number: string; item: string; amount: number; status: string; createdAt: number; paidAt: number | null; owner: string };
type Payout = { owner: string; bank: string; account: string; iban: string; holder: string; updated_at: number };
type Data = { stats: { pro: number; newPaid: number; revenue: number; pending: number }; invoices: Invoice[]; payouts: Payout[] };
const GRID = "1fr 1fr 1.3fr 1fr 0.9fr 220px";
const pill = (c: string): CSSProperties => ({height: "24px", padding: "0 10px", borderRadius: "12px", background: `${c}22`, color: c, fontSize: "12px", fontWeight: "600", display: "inline-flex", alignItems: "center"});
const btn: CSSProperties = {height: "36px", padding: "0 14px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "14px", fontWeight: "500", display: "inline-flex", alignItems: "center", border: "0", cursor: "pointer", fontFamily: "inherit"};
const STATUS: Record<string, [string, string]> = { paid: ["Paid", "#4ADE80"], pending: ["Waiting", "#FBBF24"], cancelled: ["Cancelled", "#8E8E96"] };

export default function PlaymnSAPayments() {
  const { user } = useSession();
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState("");
  const load = useCallback(() => api<Data>("/admin/payments").then(setD).catch((e: Error) => setErr(e.message)), []);
  useEffect(() => { load(); }, [load]);
  const set = (i: Invoice, status: "paid" | "cancelled") => {
    if (!confirm(status === "paid" ? `Confirm you received ${mnt(i.amount)} with reference ${i.number} from ${i.owner}? This turns Pro on.` : `Cancel invoice #${i.number}?`)) return;
    api(`/admin/payments/${i.id}`, { method: "PATCH", body: { status } }).then(load).catch((e: Error) => setErr(e.message));
  };
  const me = avatar(user?.avatar);
  const stats: [string, string, string][] = d ? [
    ["Pro subscriptions", String(d.stats.pro), `+${d.stats.newPaid} paid this month`], ["Waiting transfers", String(d.stats.pending), "confirm below"],
    ["Revenue · this month", mnt(d.stats.revenue), "confirmed transfers"], ["Payout accounts", String(d.payouts.length), "owners ready for store sales"],
  ] : [];

  return (
    <main style={{flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "18px", padding: "8px 8px 0"}}>
      <div style={{display: "flex", alignItems: "center", gap: "12px"}}><div style={{flex: "1", fontSize: "26px", fontWeight: "700", letterSpacing: "-0.02em"}}>{"Payments"}</div><img src={me.src} alt="" width="36" height="36" style={{width: "36px", height: "36px", flex: "none", borderRadius: "4px", ...me.style}} /></div>
      {err && <div role="alert" style={{fontSize: "13px", color: "#FF8A5B"}}>{err}</div>}
      <div className="server-stats" style={{display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "14px"}}>{stats.map(([k, v, sub]) => (
        <div key={k} style={{padding: "20px 0 0", borderTop: "1px solid #19191C"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{k}</span><div style={{marginTop: "10px", fontSize: "28px", fontWeight: "700"}}>{v}</div><div style={{marginTop: "6px", fontSize: "13px", color: "#8E8E96"}}>{sub}</div></div>))}</div>
      <div style={{borderRadius: "16px", background: "#121214", overflowX: "auto"}}>
        <div style={{minWidth: "760px"}}>
          <div style={{height: "44px", padding: "0 20px", display: "grid", gridTemplateColumns: GRID, alignItems: "center", fontSize: "12px", color: "#8E8E96"}}><span>{"Invoice"}</span><span>{"Owner"}</span><span>{"Item"}</span><span>{"Amount"}</span><span>{"Status"}</span><span /></div>
          {d && d.invoices.length === 0 && <div style={{padding: "20px", borderTop: "1px solid #19191C", fontSize: "14px", color: "#8E8E96"}}>{"No invoices yet. They appear when an owner clicks Upgrade to Pro."}</div>}
          {d?.invoices.map((i) => { const [t, c] = STATUS[i.status] ?? [i.status, "#8E8E96"]; return (
            <div key={i.id} style={{height: "60px", padding: "0 20px", display: "grid", gridTemplateColumns: GRID, alignItems: "center", fontSize: "14px", borderTop: "1px solid #19191C"}}>
              <span style={{fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontSize: "13px"}}>{`#${i.number}`}</span>
              <span><Link to={`/u/${i.owner}`} style={{color: "#EDEDEF"}}>{i.owner}</Link></span>
              <span>{i.item}</span><span>{mnt(i.amount)}</span><span><span style={pill(c)}>{t}</span></span>
              <span style={{display: "flex", gap: "6px"}}>{i.status === "pending" ? <>
                <button type="button" onClick={() => set(i, "cancelled")} style={btn}>{"Cancel"}</button>
                <button type="button" onClick={() => set(i, "paid")} style={{...btn, background: "#4F5BEA", color: "#FFF", fontWeight: "600"}}>{"Mark paid"}</button>
              </> : <span style={{fontSize: "12px", color: "#8E8E96"}}>{i.paidAt ? new Date(i.paidAt).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : ""}</span>}</span>
            </div>); })}
        </div>
      </div>
      <div style={{padding: "20px 0 0", borderTop: "1px solid #19191C"}}>
        <div style={{fontSize: "16px", fontWeight: "600", marginBottom: "6px"}}>{"Owner payout accounts"}</div>
        {d && d.payouts.length === 0 && <div style={{padding: "14px 0", borderTop: "1px solid #19191C", fontSize: "13px", color: "#8E8E96"}}>{"No owner has added a bank account yet."}</div>}
        {d?.payouts.map((p) => (
          <div key={p.owner} style={{display: "flex", alignItems: "center", gap: "14px", padding: "12px 0", borderTop: "1px solid #19191C", fontSize: "14px", flexWrap: "wrap"}}>
            <Link to={`/u/${p.owner}`} style={{width: "140px", color: "#EDEDEF"}}>{p.owner}</Link><span style={{flex: "1", minWidth: "140px"}}>{p.bank}</span>
            <span style={{fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontSize: "13px", color: "#C9C9D1"}}>{`•••• ${p.account.slice(-4)}`}</span><span style={{color: "#8E8E96"}}>{p.holder}</span>
          </div>))}
      </div>
    </main>
  );
}
