// Notifications list. Rebuilt from the generated design page with the design's exact styles.
import { useState } from "react";
import { Link } from "react-router-dom";
import { useStored } from "../lib/store";

const CATS = ["All", "Ranked", "Achievements", "Forum", "Servers"] as const;
type Cat = (typeof CATS)[number];
type Notif = { id: string; cat: Exclude<Cat, "All">; group: "Today" | "Earlier"; icon?: string; title: string; detail: string; time: string; unread: boolean; to: string };

// The design's notifications. Fragments of a reply have no icon image (drawn as a speech bubble).
const NOTIFS: Notif[] = [
  { id: "match", cat: "Ranked", group: "Today", icon: "/blob/b884de1daa24b6f9aeb4d49e06934ade.png", title: "Match found vs Steve4", detail: "Ranked · Sword · accepted", time: "2 min", unread: true, to: "/in-game" },
  { id: "dragon", cat: "Achievements", group: "Today", icon: "/blob/6f3871242fbb5f4377a05476a767c4b9.png", title: "You unlocked Dragon slayer", detail: "Cubiq · 11% of players have it", time: "1 h", unread: true, to: "/profile-overview" },
  { id: "bat", cat: "Forum", group: "Today", title: "Bat replied to your post", detail: "\"gg, rematch?\" · Bedwars tonight", time: "3 h", unread: false, to: "/post" },
  { id: "season", cat: "Servers", group: "Earlier", icon: "/blob/ceda10c5ff43e92720098d902ed85450.png", title: "Cubiq Season 3 starts Dec 1", detail: "Map and economy reset", time: "Yesterday", unread: false, to: "/server" },
  { id: "build", cat: "Achievements", group: "Earlier", icon: "/blob/14813b7fe530e52011c23f8691fa6ab6.png", title: "You placed #3 in Build Battle", detail: "Badge added to your profile", time: "Nov 24", unread: false, to: "/profile-overview" },
  { id: "ban", cat: "Servers", group: "Earlier", icon: "/blob/1ba15a6f97e3241782d7c38f68f23655.png", title: "Network ban on a player you reported", detail: "Thanks for reporting · Steve8", time: "Nov 22", unread: false, to: "/trust" },
];

export default function PlaymnNotifList() {
  const [cat, setCat] = useState<Cat>("All");
  const [read, setRead] = useStored<string[]>("notifs:read", []);
  const shown = NOTIFS.filter((n) => cat === "All" || n.cat === cat);
  const unread = NOTIFS.filter((n) => n.unread && !read.includes(n.id)).length;
  const markRead = (id: string) => { if (!read.includes(id)) setRead([...read, id]); };
  const markAll = () => setRead(NOTIFS.map((n) => n.id));

  return (
    <>
      <style>{"body{margin:0;background:#0A0A0B} a{color:#4F5BEA} a:hover{color:#FF6B6F} button{font-family:inherit}"}</style>
      {" "}{" "}<div style={{width: "100%", minHeight: "900px", background: "#0A0A0B", fontFamily: "Inter, system-ui, sans-serif", color: "#EDEDEF"}}><div style={{maxWidth: "1240px", margin: "0 auto", padding: "0 40px 64px"}}><header style={{height: "72px", display: "flex", alignItems: "center", gap: "28px"}}><Link style={{display: "flex"}} to="/network"><img src="/blob/110ea224620a157ccbdaa0699f45c570.png" alt="Playmn" style={{height: "28px", width: "auto", flex: "none", display: "block"}} /></Link><nav style={{flex: "1", display: "flex", gap: "4px"}}><Link style={{height: "36px", padding: "0 14px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", textDecoration: "none", background: "transparent", color: "#8E8E96"}} to="/servers">{"Servers"}</Link><Link style={{height: "36px", padding: "0 14px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", textDecoration: "none", background: "transparent", color: "#8E8E96"}} to="/ranked">{"Ranked"}</Link><Link style={{height: "36px", padding: "0 14px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", textDecoration: "none", background: "transparent", color: "#8E8E96"}} to="/tiers">{"Tiers"}</Link><Link style={{height: "36px", padding: "0 14px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", textDecoration: "none", background: "transparent", color: "#8E8E96"}} to="/season">{"Seasons"}</Link><Link style={{height: "36px", padding: "0 14px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", textDecoration: "none", background: "transparent", color: "#8E8E96"}} to="/events">{"Events"}</Link><Link style={{height: "36px", padding: "0 14px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", textDecoration: "none", background: "transparent", color: "#8E8E96"}} to="/feed">{"Forum"}</Link></nav><span style={{width: "220px", height: "38px", padding: "0 12px", borderRadius: "10px", background: "#121214", display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", color: "#8E8E96"}}><svg width="15" height="15" viewBox="0 0 24 24" fill="#8E8E96" style={{color: "#8E8E96", flex: "none"}} aria-hidden="true"><path fillRule="evenodd" d="M10.5 3a7.5 7.5 0 1 1 0 15 7.5 7.5 0 0 1 0-15Zm0 3a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9Z" /><rect x="15" y="14" width="3" height="8" rx="1.5" transform="rotate(-45 16.5 18)" /></svg>{"Players, servers"}</span><Link aria-label="Messages" style={{position: "relative", width: "38px", height: "38px", borderRadius: "10px", display: "flex", alignItems: "center", justifyContent: "center", background: "#121214"}} to="/messages"><svg width="17" height="17" viewBox="0 0 24 24" fill="#EDEDEF" style={{color: "#EDEDEF", flex: "none"}} aria-hidden="true"><path d="M5 4h14a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-7l-5 4v-4H5a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3Z" /></svg><span style={{position: "absolute", top: "-4px", right: "-4px", minWidth: "18px", height: "18px", padding: "0 5px", boxSizing: "border-box", borderRadius: "9px", background: "#4F5BEA", color: "#FFF", fontSize: "10px", fontWeight: "700", display: "flex", alignItems: "center", justifyContent: "center"}}>{"3"}</span></Link><Link aria-label="Notifications" style={{width: "38px", height: "38px", borderRadius: "10px", display: "flex", alignItems: "center", justifyContent: "center", background: "#121214"}} to="/notif-list"><svg width="17" height="17" viewBox="0 0 24 24" fill="#8E8E96" style={{color: "#8E8E96", flex: "none"}} aria-hidden="true"><path d="M12 2.5a6 6 0 0 1 6 6v3.6l1.6 2.6a1.5 1.5 0 0 1-1.3 2.3H5.7a1.5 1.5 0 0 1-1.3-2.3L6 12.1V8.5a6 6 0 0 1 6-6Z" /><rect x="9" y="18.5" width="6" height="3" rx="1.5" /></svg></Link><Link style={{display: "flex", alignItems: "center", gap: "10px", textDecoration: "none", color: "#EDEDEF", fontSize: "14px"}} to="/identity"><img src="/blob/b10fc9c45160663da0fe5cef7fd93fa4.png" alt="" width="34" height="34" style={{width: "34px", height: "34px", flex: "none", borderRadius: "4px", imageRendering: "pixelated"}} />{"Steve"}</Link></header><div style={{display: "flex", flexDirection: "column", gap: "40px", paddingTop: "16px"}}><section style={{paddingTop: "24px", maxWidth: "760px"}}><div style={{display: "flex", alignItems: "center"}}><span style={{flex: "1", fontSize: "26px", fontWeight: "800"}}>{"Notifications"}</span><button type="button" onClick={markAll} disabled={unread === 0} style={{fontSize: "13px", color: unread === 0 ? "#8E8E96" : "#4F5BEA", border: "0", background: "transparent", padding: "0", cursor: unread === 0 ? "default" : "pointer"}}>{"Mark all read"}</button><span style={{width: "16px"}} /><Link style={{fontSize: "13px", color: "#8E8E96"}} to="/notifs">{"Settings"}</Link></div><div style={{marginTop: "14px"}}><div role="tablist" style={{display: "flex", gap: "6px"}}>{CATS.map((c) => (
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
    </section></div></div></div>{" "}
    </>
  );
}
