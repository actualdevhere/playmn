// Notifications list. Rebuilt from the generated design page with the design's exact styles.
import { useState } from "react";
import { Link } from "react-router-dom";
import { useStored } from "../lib/store";

import { NOTIFS, CATS, type Cat } from "../data/notifications";

export default function PlaymnNotifList() {
  const [cat, setCat] = useState<Cat>("All");
  const [read, setRead] = useStored<string[]>("notifs:read", []);
  const shown = NOTIFS.filter((n) => cat === "All" || n.cat === cat);
  const unread = NOTIFS.filter((n) => n.unread && !read.includes(n.id)).length;
  const markRead = (id: string) => { if (!read.includes(id)) setRead([...read, id]); };
  const markAll = () => setRead(NOTIFS.map((n) => n.id));

  return (
    <>
      <div style={{display: "flex", flexDirection: "column", gap: "40px", paddingTop: "16px"}}><section style={{paddingTop: "24px", maxWidth: "760px"}}><div style={{display: "flex", alignItems: "center"}}><span style={{flex: "1", fontSize: "26px", fontWeight: "800"}}>{"Notifications"}</span><button type="button" onClick={markAll} disabled={unread === 0} style={{fontSize: "13px", color: unread === 0 ? "#8E8E96" : "#4F5BEA", border: "0", background: "transparent", padding: "0", cursor: unread === 0 ? "default" : "pointer"}}>{"Mark all read"}</button><span style={{width: "16px"}} /><Link style={{fontSize: "13px", color: "#8E8E96"}} to="/notifs">{"Settings"}</Link></div><div style={{marginTop: "14px"}}><div role="tablist" style={{display: "flex", gap: "6px"}}>{CATS.map((c) => (
        <button key={c} type="button" role="tab" aria-selected={cat === c} onClick={() => setCat(c)} style={{height: "32px", padding: "0 12px", borderRadius: "8px", fontSize: "13px", display: "flex", alignItems: "center", border: "0", cursor: "pointer", background: cat === c ? "#222226" : "transparent", color: cat === c ? "#EDEDEF" : "#8E8E96"}}>{c}</button>
      ))}</div></div>
      {(["Today", "Earlier"] as const).map((group) => {
        const items = shown.filter((n) => n.group === group);
        if (!items.length) return null;
        return (
          <div key={group}><div style={{fontSize: "13px", color: "#8E8E96", margin: "18px 0 6px"}}>{group}</div>
            {items.map((n) => {
              const isUnread = n.unread && !read.includes(n.id);
              return (
                <Link key={n.id} to={n.to} onClick={() => markRead(n.id)} style={{display: "flex", alignItems: "center", gap: "14px", padding: "14px 12px", borderRadius: "12px", background: isUnread ? "#4F5BEA10" : "transparent", color: "#EDEDEF", textDecoration: "none"}}>
                  {n.icon ? <img src={n.icon} alt="" aria-hidden="true" width="30" height="30" style={{width: "30px", height: "30px", flex: "none", imageRendering: "pixelated"}} /> : <span style={{width: "30px", height: "30px", display: "flex", alignItems: "center", justifyContent: "center"}}><svg width="20" height="20" viewBox="0 0 24 24" fill="#8E8E96" style={{color: "#8E8E96", flex: "none"}} aria-hidden="true"><path d="M5 4h14a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-7l-5 4v-4H5a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3Z" /></svg></span>}
                  <div style={{flex: "1"}}><div style={{fontSize: "14px", fontWeight: isUnread ? "600" : "400"}}>{n.title}</div><div style={{fontSize: "12px", color: "#8E8E96"}}>{n.detail}</div></div><span style={{fontSize: "12px", color: "#8E8E96"}}>{n.time}</span>{isUnread ? <span style={{width: "8px", height: "8px", borderRadius: "50%", background: "#4F5BEA"}} /> : <span style={{width: "8px"}} />}
                </Link>
              );
            })}
          </div>
        );
      })}
      {shown.length === 0 && <div style={{marginTop: "24px", fontSize: "14px", color: "#8E8E96"}}>No notifications here.</div>}
    </section></div>{" "}
    </>
  );
}
