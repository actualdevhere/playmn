// Pay an invoice right on the page through wire.mn: QR code + bank-app buttons, then wait for the payment.
import { useCallback, useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { api } from "../lib/api";

type Deeplink = { name?: string; description?: string; logo?: string; link?: string; url?: string };
type NextAction = {
  type: "qr" | "redirect_to_url" | "loan_app" | "loan_credit_decision" | "poll";
  qr?: { text?: string; image_url?: string; deeplinks?: Deeplink[] };
  redirect_to_url?: { url?: string };
  loan_app?: { deeplink?: string };
};
type Start = { status: "pending" | "paid"; nextAction?: NextAction; expiresAt?: number | null };

const mnt = (n: number) => `₮${n.toLocaleString("en-US")}`;
const btn = {height: "44px", padding: "0 18px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "14px", fontWeight: "500", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", border: "0", cursor: "pointer", fontFamily: "inherit", textDecoration: "none"} as const;

export function WirePay({ invoiceId, amount, onPaid }: { invoiceId: string; amount: number; onPaid: () => void }) {
  const [state, setState] = useState<"loading" | "ready" | "paid" | "error">("loading");
  const [action, setAction] = useState<NextAction | null>(null);
  const [qr, setQr] = useState("");
  const [expires, setExpires] = useState<number | null>(null);
  const [left, setLeft] = useState(0);
  const [err, setErr] = useState("");
  const paidRef = useRef(false);

  const start = useCallback(() => {
    setState("loading"); setErr(""); setQr("");
    api<Start>(`/billing/invoices/${invoiceId}/wire`, { method: "POST" }).then((r) => {
      if (r.status === "paid") { setState("paid"); return; }
      setAction(r.nextAction ?? null); setExpires(r.expiresAt ? r.expiresAt * 1000 : null); setState("ready");
    }).catch((e: Error) => { setErr(e.message); setState("error"); });
  }, [invoiceId]);
  useEffect(() => { start(); }, [start]);

  // Draw the QR ourselves from qr.text (sharp at any size); fall back to wire.mn's image.
  useEffect(() => {
    const text = action?.qr?.text;
    if (text) QRCode.toDataURL(text, { margin: 1, width: 440, color: { dark: "#0A0A0B", light: "#FFFFFF" } }).then(setQr).catch(() => setQr(action?.qr?.image_url ?? ""));
    else setQr(action?.qr?.image_url ?? "");
  }, [action]);

  // Check every few seconds until it's paid.
  useEffect(() => {
    if (state !== "ready") return;
    const t = setInterval(() => {
      api<{ status: string }>(`/billing/invoices/${invoiceId}/check`, { method: "POST" }).then((r) => {
        if (r.status === "paid" && !paidRef.current) { paidRef.current = true; setState("paid"); setTimeout(onPaid, 1800); }
      }).catch(() => {});
    }, 4000);
    return () => clearInterval(t);
  }, [state, invoiceId, onPaid]);
  useEffect(() => {
    if (!expires) return;
    const tick = () => setLeft(Math.max(0, Math.round((expires - Date.now()) / 1000)));
    tick(); const t = setInterval(tick, 1000); return () => clearInterval(t);
  }, [expires]);
  useEffect(() => { if (state === "paid" && !paidRef.current) { paidRef.current = true; setTimeout(onPaid, 1800); } }, [state, onPaid]);

  if (state === "paid") {
    return (
      <div className="page-enter" style={{padding: "28px", borderRadius: "16px", background: "#4ADE8014", boxShadow: "inset 0 0 0 1px #4ADE8055", display: "flex", alignItems: "center", gap: "16px"}}>
        <span style={{width: "48px", height: "48px", borderRadius: "50%", background: "#4ADE80", display: "flex", alignItems: "center", justifyContent: "center", flex: "none"}}><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5 10 17.5 19 7" fill="none" stroke="#0A0A0B" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
        <div><div style={{fontSize: "18px", fontWeight: "700"}}>Payment received</div><div style={{fontSize: "14px", color: "#8E8E96", marginTop: "2px"}}>{`${mnt(amount)} paid. Your plan is on.`}</div></div>
      </div>
    );
  }
  if (state === "error") {
    return (
      <div style={{display: "flex", flexDirection: "column", gap: "10px", alignItems: "flex-start"}}>
        <div role="alert" style={{fontSize: "14px", color: "#FF8A5B"}}>{err}</div>
        <button type="button" onClick={start} style={btn}>Try again</button>
      </div>
    );
  }
  const links = (action?.qr?.deeplinks ?? []).map((d) => ({ name: d.name || d.description || "Bank app", href: d.link || d.url || "", logo: d.logo })).filter((d) => d.href);
  const expired = expires !== null && left === 0;
  return (
    <div style={{display: "flex", gap: "24px", flexWrap: "wrap", alignItems: "flex-start"}}>
      <div style={{width: "220px", flex: "none", display: "flex", flexDirection: "column", alignItems: "center", gap: "10px"}}>
        <div style={{width: "220px", height: "220px", borderRadius: "16px", background: "#FFFFFF", padding: "10px", boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", position: "relative", opacity: expired ? 0.25 : 1}}>
          {state === "loading" || !qr ? <span className="pm-spin" aria-label="Loading" style={{width: "28px", height: "28px", borderRadius: "50%", border: "3px solid #2224", borderTopColor: "#4F5BEA"}} />
            : <img src={qr} alt="Payment QR code" width="200" height="200" style={{width: "200px", height: "200px", imageRendering: "pixelated"}} />}
        </div>
        <div style={{fontSize: "12px", color: "#8E8E96", textAlign: "center"}}>{expired ? "This QR expired." : `Scan with QPay or any bank app${left ? ` · ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : ""}`}</div>
        {expired && <button type="button" onClick={start} style={btn}>New QR</button>}
      </div>
      <div style={{flex: "1", minWidth: "220px", display: "flex", flexDirection: "column", gap: "12px"}}>
        <div style={{fontSize: "28px", fontWeight: "800", letterSpacing: "-0.02em"}}>{mnt(amount)}</div>
        <div style={{display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", color: "#8E8E96"}}><span className="pm-pulse" style={{width: "8px", height: "8px", borderRadius: "50%", background: "#FBBF24"}} />{state === "loading" ? "Preparing payment…" : "Waiting for payment. This updates by itself."}</div>
        {action?.type === "redirect_to_url" && action.redirect_to_url?.url && <a href={action.redirect_to_url.url} style={{...btn, background: "#4F5BEA", color: "#FFF", fontWeight: "600", alignSelf: "flex-start"}}>Continue to payment</a>}
        {action?.type === "loan_app" && action.loan_app?.deeplink && <a href={action.loan_app.deeplink} style={{...btn, background: "#4F5BEA", color: "#FFF", fontWeight: "600", alignSelf: "flex-start"}}>Open the app</a>}
        {links.length > 0 && <>
          <div style={{fontSize: "13px", color: "#8E8E96"}}>On your phone? Open your bank app:</div>
          <div style={{display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: "8px"}}>
            {links.map((d) => (
              <a key={d.name + d.href} href={d.href} style={{...btn, justifyContent: "flex-start", height: "48px", padding: "0 12px", background: "#0A0A0B", boxShadow: "inset 0 0 0 1px #2A2A2F"}}>
                {d.logo ? <img src={d.logo} alt="" width="24" height="24" style={{width: "24px", height: "24px", borderRadius: "6px", flex: "none", objectFit: "cover"}} /> : <span style={{width: "24px", height: "24px", borderRadius: "6px", background: "#222226", flex: "none"}} />}
                <span style={{overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: "13px"}}>{d.name}</span>
              </a>))}
          </div>
        </>}
      </div>
    </div>
  );
}
