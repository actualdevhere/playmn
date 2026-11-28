// Super-admin plans & settings: Free/Pro limits and prices, Playmn's bank account for Pro transfers, network announcement.
import { Select } from "../components/select";
import { useEffect, useState, type CSSProperties } from "react";
import { api } from "../lib/api";
import { avatar } from "../lib/avatar";
import { useSession } from "../lib/session";

type Plan = { price: number; fee: number; domain: boolean; seats: number; servers: number; storage: string };
type Bank = { bank: string; account: string; iban: string; holder: string };
type Data = { plans: { free: Plan; plus: Plan; pro: Plan }; bank: Bank | null; announcement: { text: string; on: boolean } | null; banks: string[] };
const card: CSSProperties = {padding: "24px", borderRadius: "16px", background: "#121214", display: "flex", flexDirection: "column", gap: "4px", minWidth: "0"};
const input: CSSProperties = {height: "36px", padding: "0 10px", borderRadius: "8px", background: "#0A0A0B", border: "1px solid #2A2A2F", fontSize: "14px", color: "#EDEDEF", fontFamily: "inherit", outline: "0", width: "140px", boxSizing: "border-box", textAlign: "right"};
const field: CSSProperties = {height: "44px", padding: "0 14px", borderRadius: "10px", background: "#0A0A0B", border: "1px solid #2A2A2F", fontSize: "14px", color: "#EDEDEF", fontFamily: "inherit", outline: "0", width: "100%", boxSizing: "border-box"};
const btn: CSSProperties = {height: "44px", padding: "0 18px", borderRadius: "10px", background: "#4F5BEA", color: "#FFF", fontSize: "14px", fontWeight: "600", display: "inline-flex", alignItems: "center", border: "0", cursor: "pointer", fontFamily: "inherit"};
const row: CSSProperties = {height: "48px", display: "flex", alignItems: "center", gap: "12px", borderTop: "1px solid #19191C", fontSize: "14px"};

export default function PlaymnSASettings() {
  const { user } = useSession();
  const [d, setD] = useState<Data | null>(null);
  const [msg, setMsg] = useState<Record<string, { text: string; ok: boolean }>>({});
  useEffect(() => { api<Data>("/admin/settings").then((r) => setD({ ...r, bank: r.bank ?? { bank: r.banks[0], account: "", iban: "", holder: "" }, announcement: r.announcement ?? { text: "", on: false } })).catch(() => {}); }, []);
  if (!d) return <main style={{flex: "1"}} aria-busy="true" />;
  const save = (where: string, body: object) => api("/admin/settings", { method: "PUT", body }).then(() => setMsg({ ...msg, [where]: { text: "Saved.", ok: true } })).catch((e: Error) => setMsg({ ...msg, [where]: { text: e.message, ok: false } }));
  const setPlan = (k: "free" | "plus" | "pro", p: Partial<Plan>) => setD({ ...d, plans: { ...d.plans, [k]: { ...d.plans[k], ...p } } });
  const status = (w: string) => msg[w] && <span role="status" style={{fontSize: "13px", color: msg[w].ok ? "#4ADE80" : "#FF8A5B"}}>{msg[w].text}</span>;
  const me = avatar(user?.avatar);

  return (
    <main style={{flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "18px", padding: "8px 8px 0"}}>
      <div style={{display: "flex", alignItems: "center", gap: "12px"}}><div style={{flex: "1", fontSize: "26px", fontWeight: "700", letterSpacing: "-0.02em"}}>{"Plans & settings"}</div><img src={me.src} alt="" width="36" height="36" style={{width: "36px", height: "36px", flex: "none", borderRadius: "4px", ...me.style}} /></div>
      <div className="form-3" style={{display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "16px", alignItems: "start"}}>
        {(["free", "plus", "pro"] as const).map((k) => { const p = d.plans[k]; return (
          <div key={k} style={card}>
            <div style={{fontSize: "18px", fontWeight: "700", marginBottom: "8px"}}>{{ free: "Free", plus: "Plus", pro: "Pro" }[k]}</div>
            {([["Price / month (₮)", "price"], ["Store fee (%)", "fee"], ["Servers", "servers"], ["Staff seats", "seats"]] as const).map(([label, key]) => (
              <label key={key} style={row}><span style={{flex: "1", color: "#8E8E96"}}>{label}</span><input type="number" min={0} value={p[key]} disabled={k === "free" && key === "price"} onChange={(e) => setPlan(k, { [key]: Number(e.target.value) })} style={{...input, width: "110px"}} /></label>))}
            <label style={row}><span style={{flex: "1", color: "#8E8E96"}}>{"Storage"}</span><input value={p.storage} onChange={(e) => setPlan(k, { storage: e.target.value })} style={input} /></label>
            <label style={row}><span style={{flex: "1", color: "#8E8E96"}}>{"Custom domain"}</span><input type="checkbox" checked={p.domain} onChange={(e) => setPlan(k, { domain: e.target.checked })} style={{width: "18px", height: "18px", accentColor: "#4F5BEA"}} /></label>
          </div>); })}
      </div>
      <div style={{display: "flex", gap: "12px", alignItems: "center", justifyContent: "flex-end"}}>{status("plans")}<button type="button" onClick={() => save("plans", { plans: d.plans })} style={btn}>{"Save plans"}</button></div>

      <div className="form-2" style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", alignItems: "start"}}>
        <form onSubmit={(e) => { e.preventDefault(); save("bank", { bank: d.bank }); }} style={{...card, gap: "12px"}}>
          <div style={{fontSize: "16px", fontWeight: "600"}}>{"Playmn bank account"}</div>
          <div style={{fontSize: "13px", color: "#8E8E96"}}>{"Owners see this when they upgrade to Pro and pay by transfer. wire.mn replaces this when it's connected."}</div>
          <Select aria-label="Bank" value={d.bank!.bank} onChange={(v) => setD({ ...d, bank: { ...d.bank!, bank: v } })} options={d.banks} style={field} />
          <input className="design-input" aria-label="Account number" placeholder="Account number" value={d.bank!.account} onChange={(e) => setD({ ...d, bank: { ...d.bank!, account: e.target.value } })} style={field} />
          <input className="design-input" aria-label="IBAN" placeholder="IBAN (MN…)" value={d.bank!.iban} onChange={(e) => setD({ ...d, bank: { ...d.bank!, iban: e.target.value } })} style={field} />
          <input className="design-input" aria-label="Account holder" placeholder="Account holder (company or name)" value={d.bank!.holder} onChange={(e) => setD({ ...d, bank: { ...d.bank!, holder: e.target.value } })} style={field} />
          <div style={{display: "flex", gap: "12px", alignItems: "center", justifyContent: "flex-end"}}>{status("bank")}<button type="submit" style={btn}>{"Save account"}</button></div>
        </form>
        <form onSubmit={(e) => { e.preventDefault(); save("announcement", { announcement: d.announcement }); }} style={{...card, gap: "12px"}}>
          <div style={{fontSize: "16px", fontWeight: "600"}}>{"Network announcement"}</div>
          <div style={{fontSize: "13px", color: "#8E8E96"}}>{"A banner at the top of every Playmn network page. Players can close it."}</div>
          <input className="design-input" aria-label="Message" maxLength={140} placeholder="Season 3 rewards are live!" value={d.announcement!.text} onChange={(e) => setD({ ...d, announcement: { ...d.announcement!, text: e.target.value } })} style={field} />
          {d.announcement!.text && <div style={{padding: "12px 14px", borderRadius: "10px", background: "#4F5BEA22", color: "#C7CBFF", fontSize: "14px"}}>{d.announcement!.text}</div>}
          <label style={{display: "flex", alignItems: "center", gap: "10px", fontSize: "14px"}}><input type="checkbox" checked={d.announcement!.on} onChange={(e) => setD({ ...d, announcement: { ...d.announcement!, on: e.target.checked } })} style={{width: "18px", height: "18px", accentColor: "#4F5BEA"}} />{"Show it now"}</label>
          <div style={{display: "flex", gap: "12px", alignItems: "center", justifyContent: "flex-end"}}>{status("announcement")}<button type="submit" style={btn}>{"Publish"}</button></div>
        </form>
      </div>
    </main>
  );
}
