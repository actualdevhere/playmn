// Owner billing: plan, Pro upgrade by bank transfer (wire.mn later), payout bank account, invoices. Design's Billing styles.
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { api } from "../lib/api";
import { avatar } from "../lib/avatar";
import { loginPath, useSession } from "../lib/session";

type Plan = { price: number; fee: number; domain: boolean; seats: number; servers: number; storage: string };
type Bank = { bank: string; account: string; iban: string; holder: string };
type Invoice = { id: string; number: string; item: string; months: number; amount: number; status: string; createdAt: number; paidAt: number | null };
type PlanKey = "free" | "plus" | "pro";
const NAME: Record<PlanKey, string> = { free: "Free", plus: "Plus", pro: "Pro" };
type Billing = { plan: PlanKey; planUntil: number | null; plans: Record<PlanKey, Plan>; wire: boolean; invoices: Invoice[]; payout: Bank | null; banks: string[]; usage: { servers: number; seats: number }; payTo: Bank | null };

export const mnt = (n: number) => `₮${n.toLocaleString("en-US")}`;
const day = (t: number) => new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const btn: CSSProperties = {height: "44px", padding: "0 18px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "14px", fontWeight: "500", display: "inline-flex", alignItems: "center", gap: "8px", border: "0", cursor: "pointer", fontFamily: "inherit"};
const primary: CSSProperties = {...btn, background: "#4F5BEA", color: "#FFF", fontWeight: "600"};
const field: CSSProperties = {height: "44px", padding: "0 14px", borderRadius: "10px", background: "#0A0A0B", border: "1px solid #2A2A2F", fontSize: "14px", color: "#EDEDEF", fontFamily: "inherit", outline: "0", width: "100%", boxSizing: "border-box"};
const card: CSSProperties = {padding: "24px", borderRadius: "16px", background: "#121214"};
const pill = (c: string): CSSProperties => ({height: "24px", padding: "0 10px", borderRadius: "12px", background: `${c}22`, color: c, fontSize: "12px", fontWeight: "600", display: "inline-flex", alignItems: "center"});
const STATUS: Record<string, string> = { paid: "#4ADE80", pending: "#FBBF24", cancelled: "#8E8E96" };

function Bar({ label, used, max }: { label: string; used: number; max: number }) {
  return (
    <div style={{display: "flex", flexDirection: "column", gap: "8px"}}>
      <div style={{display: "flex", justifyContent: "space-between", fontSize: "14px"}}><span>{label}</span><span style={{color: used > max ? "#FF8A5B" : "#8E8E96"}}>{`${used} / ${max}`}</span></div>
      <div style={{height: "6px", borderRadius: "3px", background: "#222226", overflow: "hidden"}}><div style={{width: `${Math.min(100, (used / max) * 100)}%`, height: "100%", background: used > max ? "#FF8A5B" : "#4F5BEA"}} /></div>
    </div>
  );
}

export default function PlaymnBilling() {
  const { user, loaded } = useSession();
  const [b, setB] = useState<Billing | null>(null);
  const [months, setMonths] = useState(1);
  const [want, setWant] = useState<"plus" | "pro">("pro");
  const [params, setParams] = useSearchParams();
  const [paying, setPaying] = useState(false);
  const [bank, setBank] = useState<Bank>({ bank: "", account: "", iban: "", holder: "" });
  const [editing, setEditing] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean; where: string } | null>(null);
  const load = useCallback(() => api<Billing>("/billing").then((r) => { setB(r); if (r.payout) setBank(r.payout); else setBank((x) => ({ ...x, bank: x.bank || r.banks[0] })); }).catch(() => {}), []);
  useEffect(() => { if (user) load(); }, [user, load]);
  // Back from wire.mn checkout: ask Playmn to check the payment, then refresh.
  useEffect(() => {
    const inv = params.get("invoice");
    if (!user || !inv) return;
    api<{ status: string }>(`/billing/invoices/${inv}/check`, { method: "POST" })
      .then((r) => setMsg({ text: r.status === "paid" ? "Payment received. Your plan is on." : "Payment not received yet. If you paid, it shows here within a minute.", ok: r.status === "paid", where: "plan" }))
      .catch(() => {}).finally(() => { setParams({}, { replace: true }); load(); });
  }, [user, params, setParams, load]);
  if (loaded && !user) return <Navigate to={loginPath()} replace />;
  if (!b) return <main style={{flex: "1"}} aria-busy="true" />;

  const plan = b.plans[b.plan];
  const pending = b.invoices.find((i) => i.status === "pending");
  const payOnline = (i: Invoice) => { setPaying(true); setMsg(null); api<{ url: string }>(`/billing/invoices/${i.id}/wire`, { method: "POST" }).then((r) => { window.location.href = r.url; }).catch((e: Error) => { setPaying(false); setMsg({ text: e.message, ok: false, where: "plan" }); }); };
  const upgrade = () => { setMsg(null); api("/billing/upgrade", { body: { months, plan: want } }).then(load).catch((e: Error) => setMsg({ text: e.message, ok: false, where: "plan" })); };
  const cancel = (i: Invoice) => { if (confirm(`Cancel invoice #${i.number}?`)) api(`/billing/invoices/${i.id}/cancel`, { method: "POST" }).then(load).catch(() => {}); };
  const saveBank = () => { setMsg(null); api<{ payout: Bank }>("/billing/payout", { method: "PUT", body: bank }).then(() => { setEditing(false); setMsg({ text: "Payout account saved.", ok: true, where: "bank" }); load(); }).catch((e: Error) => setMsg({ text: e.message, ok: false, where: "bank" })); };
  const me = avatar(user?.avatar);
  const copy = (t: string) => navigator.clipboard?.writeText(t).catch(() => {});

  return (
    <main style={{flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "18px", padding: "8px 8px 0"}}>
      <div style={{display: "flex", alignItems: "center", gap: "12px"}}><div style={{flex: "1", fontSize: "26px", fontWeight: "700", letterSpacing: "-0.02em"}}>{"Billing"}</div><img src={me.src} alt="" width="36" height="36" style={{width: "36px", height: "36px", flex: "none", borderRadius: "4px", ...me.style}} /></div>
      <div className="server-cols" style={{display: "grid", gridTemplateColumns: "1fr 360px", gap: "16px", alignItems: "start"}}>
        <div style={{display: "flex", flexDirection: "column", gap: "16px", minWidth: "0"}}>
          <div style={{...card, display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap"}}>
            <div style={{flex: "1", minWidth: "200px"}}>
              <div style={{fontSize: "13px", color: "#8E8E96"}}>{"Current plan"}</div>
              <div style={{marginTop: "6px", fontSize: "28px", fontWeight: "800"}}>{NAME[b.plan]}</div>
              <div style={{marginTop: "4px", fontSize: "14px", color: "#8E8E96"}}>{b.plan !== "free" ? `${mnt(b.plans[b.plan].price)} / month · active until ${day(b.planUntil!)}` : `${plan.fee}% fee on store sales · ${plan.servers} server${plan.servers > 1 ? "s" : ""} · ${plan.seats} staff seats`}</div>
            </div>
            {!pending && <div style={{display: "flex", gap: "8px", alignItems: "center"}}>
              <select aria-label="Plan" value={want} onChange={(e) => setWant(e.target.value as "plus" | "pro")} style={{...field, width: "auto"}}>{(b.plan === "pro" ? ["pro"] as const : ["plus", "pro"] as const).map((k) => <option key={k} value={k}>{NAME[k]}</option>)}</select>
              <select aria-label="Months" value={months} onChange={(e) => setMonths(Number(e.target.value))} style={{...field, width: "auto"}}>{[1, 3, 12].map((m) => <option key={m} value={m}>{`${m} month${m > 1 ? "s" : ""} · ${mnt(b.plans[want].price * m)}`}</option>)}</select>
              <button type="button" onClick={upgrade} style={primary}>{b.plan === want ? `Extend ${NAME[want]}` : `Get ${NAME[want]}`}</button>
            </div>}
          </div>
          {msg?.where === "plan" && <div role="alert" style={{fontSize: "13px", color: msg.ok ? "#4ADE80" : "#FF8A5B"}}>{msg.text}</div>}
          {pending && (
            <div style={{...card, boxShadow: "inset 0 0 0 1px #FBBF2466", display: "flex", flexDirection: "column", gap: "14px"}}>
              <div style={{display: "flex", alignItems: "center", gap: "10px"}}><span style={pill("#FBBF24")}>{"Waiting for payment"}</span><span style={{flex: "1", fontSize: "14px", color: "#8E8E96"}}>{`#${pending.number} · ${pending.item}`}</span><button type="button" onClick={() => cancel(pending)} style={{...btn, height: "32px", padding: "0 12px", fontSize: "13px"}}>{"Cancel"}</button></div>
              {b.wire && <>
                <button type="button" disabled={paying} onClick={() => payOnline(pending)} style={{...primary, alignSelf: "flex-start", height: "48px", fontSize: "15px", opacity: paying ? 0.6 : 1}}>{paying ? "Opening wire.mn…" : `Pay ${mnt(pending.amount)} online · QPay / bank app`}</button>
                <div style={{fontSize: "13px", color: "#8E8E96"}}>{"Secure checkout by wire.mn: scan the QR or open your bank app. Your plan turns on as soon as it's paid."}</div>
                {b.payTo && <div style={{fontSize: "13px", color: "#8E8E96", paddingTop: "8px", borderTop: "1px solid #222226"}}>{"Or pay by bank transfer:"}</div>}
              </>}
              {b.payTo ? <>
                {!b.wire && <div style={{fontSize: "15px", fontWeight: "600"}}>{`Send ${mnt(pending.amount)} by bank transfer`}</div>}
                <div className="form-2" style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px 16px"}}>
                  {([["Bank", b.payTo.bank], ["Account holder", b.payTo.holder], ["Account number", b.payTo.account], ["IBAN", b.payTo.iban || "—"], ["Amount", mnt(pending.amount)], ["Reference (write this in the transfer note)", pending.number]] as const).map(([k, v]) => (
                    <div key={k} style={{padding: "4px 0 4px 12px", boxShadow: "inset 1px 0 0 #222226"}}><div style={{fontSize: "12px", color: "#8E8E96"}}>{k}</div>
                      <button type="button" title="Copy" onClick={() => copy(String(v))} style={{marginTop: "4px", padding: "0", border: "0", background: "transparent", color: k.startsWith("Reference") ? "#93C5FD" : "#EDEDEF", fontSize: "15px", fontWeight: "600", cursor: "copy", fontFamily: k === "Account number" || k === "IBAN" || k.startsWith("Reference") ? "'JetBrains Mono', ui-monospace, monospace" : "inherit", textAlign: "left"}}>{v}</button></div>))}
                </div>
                <div style={{fontSize: "13px", color: "#8E8E96"}}>{"Transfers turn the plan on when the Playmn team confirms them, usually within a few hours. You'll get a notification."}</div>
              </> : !b.wire && <div style={{fontSize: "14px", color: "#8E8E96"}}>{"Payment details are being set up. The Playmn team will message you, or open a ticket in Support."}</div>}
            </div>
          )}
          <div style={{...card, display: "flex", flexDirection: "column", gap: "16px"}}>
            <div style={{fontSize: "16px", fontWeight: "600"}}>{"Compare plans"}</div>
            <div className="form-3" style={{display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "12px"}}>
              {(["free", "plus", "pro"] as const).map((k) => { const p = b.plans[k]; const on = b.plan === k; return (
                <div key={k} style={{padding: "18px", borderRadius: "12px", background: on ? "#222226" : "#0A0A0B", boxShadow: `inset 0 0 0 1px ${on ? "#4F5BEA" : "#2A2A2F"}`, display: "flex", flexDirection: "column", gap: "8px"}}>
                  <div style={{display: "flex", alignItems: "baseline", gap: "8px"}}><span style={{fontSize: "18px", fontWeight: "700"}}>{NAME[k]}</span><span style={{flex: "1"}} /><span style={{fontSize: "15px", fontWeight: "600"}}>{p.price ? `${mnt(p.price)}/mo` : "₮0"}</span></div>
                  {[`${p.fee}% fee on store sales`, `${p.servers} server${p.servers > 1 ? "s" : ""}`, `${p.seats} staff seats`, `${p.storage} storage`, p.domain ? "Custom domain" : "playmn.app address"].map((f) => <span key={f} style={{fontSize: "13px", color: "#C9C9D1"}}>{`✓ ${f}`}</span>)}
                </div>); })}
            </div>
          </div>
          <div style={{borderRadius: "16px", background: "#121214", overflowX: "auto"}}>
            <div style={{minWidth: "520px"}}>
              <div style={{height: "44px", padding: "0 20px", display: "grid", gridTemplateColumns: "1fr 1.4fr 1fr 1fr 0.8fr", alignItems: "center", fontSize: "12px", color: "#8E8E96"}}><span>{"Invoice"}</span><span>{"Item"}</span><span>{"Date"}</span><span>{"Amount"}</span><span>{"Status"}</span></div>
              {b.invoices.length === 0 && <div style={{padding: "20px", borderTop: "1px solid #19191C", fontSize: "14px", color: "#8E8E96"}}>{"No invoices yet."}</div>}
              {b.invoices.map((i) => (
                <div key={i.id} style={{height: "56px", padding: "0 20px", display: "grid", gridTemplateColumns: "1fr 1.4fr 1fr 1fr 0.8fr", alignItems: "center", fontSize: "14px", borderTop: "1px solid #19191C"}}>
                  <span style={{fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontSize: "13px"}}>{`#${i.number}`}</span><span>{i.item}</span><span style={{color: "#8E8E96"}}>{day(i.createdAt)}</span><span>{mnt(i.amount)}</span>
                  <span><span style={pill(STATUS[i.status] ?? "#8E8E96")}>{i.status === "pending" ? "Waiting" : i.status[0].toUpperCase() + i.status.slice(1)}</span></span>
                </div>))}
            </div>
          </div>
        </div>
        <div className="side-col" style={{display: "flex", flexDirection: "column", gap: "16px", minWidth: "0"}}>
          <div style={{...card, display: "flex", flexDirection: "column", gap: "16px"}}>
            <div style={{fontSize: "16px", fontWeight: "600"}}>{"Usage"}</div>
            <Bar label="Servers" used={b.usage.servers} max={plan.servers} />
            <Bar label="Staff seats" used={b.usage.seats} max={plan.seats} />
          </div>
          <form onSubmit={(e) => { e.preventDefault(); saveBank(); }} style={{...card, display: "flex", flexDirection: "column", gap: "12px"}}>
            <div style={{display: "flex", alignItems: "center"}}><span style={{flex: "1", fontSize: "16px", fontWeight: "600"}}>{"Payout account"}</span>{b.payout && !editing && <button type="button" onClick={() => setEditing(true)} style={{...btn, height: "32px", padding: "0 12px", fontSize: "13px"}}>{"Edit"}</button>}</div>
            <div style={{fontSize: "13px", color: "#8E8E96"}}>{"Where your store money goes. Players pay you by bank transfer to this account for now. Your own payment keys (wire.mn, QPay) come later."}</div>
            {b.payout && !editing ? (
              <div style={{display: "flex", flexDirection: "column", gap: "6px", fontSize: "14px"}}>
                <span style={{fontWeight: "600"}}>{b.payout.bank}</span>
                <span style={{fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontSize: "13px", color: "#C9C9D1"}}>{`•••• ${b.payout.account.slice(-4)}${b.payout.iban ? ` · ${b.payout.iban.slice(0, 4)}…` : ""}`}</span>
                <span style={{color: "#8E8E96"}}>{b.payout.holder}</span>
              </div>
            ) : <>
              <label style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{"Bank"}</span><select value={bank.bank} onChange={(e) => setBank({ ...bank, bank: e.target.value })} style={field}>{b.banks.map((x) => <option key={x}>{x}</option>)}</select></label>
              <label style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{"Account number"}</span><input className="design-input" inputMode="numeric" value={bank.account} placeholder="5012345678" onChange={(e) => setBank({ ...bank, account: e.target.value })} style={field} /></label>
              <label style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{"IBAN (optional)"}</span><input className="design-input" value={bank.iban} placeholder="MN12 0005 00 5012345678" onChange={(e) => setBank({ ...bank, iban: e.target.value })} style={field} /></label>
              <label style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{"Account holder name"}</span><input className="design-input" value={bank.holder} placeholder="As shown at your bank" onChange={(e) => setBank({ ...bank, holder: e.target.value })} style={field} /></label>
              <div style={{display: "flex", gap: "8px", justifyContent: "flex-end"}}>{editing && <button type="button" onClick={() => { setEditing(false); if (b.payout) setBank(b.payout); }} style={btn}>{"Cancel"}</button>}<button type="submit" style={primary}>{"Save account"}</button></div>
            </>}
            {msg?.where === "bank" && <div role="status" style={{fontSize: "13px", color: msg.ok ? "#4ADE80" : "#FF8A5B"}}>{msg.text}</div>}
          </form>
        </div>
      </div>
    </main>
  );
}
