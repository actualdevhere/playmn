// Edit Playmn ID profile, with live preview. Rebuilt from the generated design page with its exact styles.
import { useEffect, useRef, useState, type ChangeEvent, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { DEFAULT_BANNER } from "../lib/avatar";
import { useSession } from "../lib/session";
import { api } from "../lib/api";
import { readImage } from "./OwnerBranding";

const BTN: CSSProperties = {height: "44px", padding: "0 18px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "14px", fontWeight: "500", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "8px", border: "0", cursor: "pointer"};
const FIELD: CSSProperties = {minHeight: "42px", boxSizing: "border-box", borderRadius: "10px", background: "#0A0A0B", border: "1px solid #2A2A2F", display: "flex", alignItems: "center", gap: "8px", fontSize: "14px", color: "#EDEDEF", fontFamily: "inherit", outline: "0", width: "100%"};
const SKIN_AVATAR = "/blob/b10fc9c45160663da0fe5cef7fd93fa4.png";
const COLORS = ["#1E2A4A", "#2A1E3F", "#1F3A2B", "#3A2A1A", "#2A2A2F"];
const MC_ICON = "/blob/9130d44192929807f92dd0fed5064ee3.png";
const TOGGLES = [
  ["showOnline", "Show when I'm online", "Show your online status on your public profile"],
  ["showHistory", "Show name history", "Name history is currently unavailable"],
] as const;

type Profile = {
  name: string; handle: string; bio: string; banner: string | null; bannerColor: string; avatar: string;
  featured: string; links: Record<"YouTube" | "Twitch" | "TikTok", string>; showOnline: boolean; showHistory: boolean;
};
// A new account starts blank; your Playmn name fills the name and handle (below).
const DEFAULT: Profile = {
  name: "", handle: "", bio: "",
  // "" = automatic: your Discord avatar/banner if you have them, otherwise the defaults.
  banner: "", bannerColor: COLORS[0], avatar: "", featured: "",
  links: { YouTube: "", Twitch: "", TikTok: "" }, showOnline: true, showHistory: true,
};

export default function PlaymnEditProfile() {
  const { user } = useSession();
  const name = user?.name ?? "";
  const [saved, setSaved] = useState<Profile | null>(null);
  const [d, setD] = useState<Profile>(DEFAULT);
  const [status, setStatus] = useState("");
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const bannerFile = useRef<HTMLInputElement>(null);
  const avatarFile = useRef<HTMLInputElement>(null);
  const GAMES = [{ name, icon: MC_ICON, meta: "Minecraft" }];
  const game = GAMES[0];

  useEffect(() => {
    if (!name) return;
    let active = true;
    setStatus("");
    setFailed(false);
    api<{ value: Partial<Profile> | null }>("/kv/profile").then(({ value }) => {
      if (!active) return;
      const profile = {
        ...DEFAULT, name, handle: name.toLowerCase(), featured: name,
        ...value, links: { ...DEFAULT.links, ...value?.links },
      };
      setSaved(profile);
      setD(profile);
    }).catch((error: Error) => {
      if (!active) return;
      setFailed(true);
      setStatus(error.message);
    });
    return () => { active = false; };
  }, [name, attempt]);

  const avatarSrc = d.avatar || user?.avatar || SKIN_AVATAR;
  const bannerSrc = d.banner === null ? null : d.banner || user?.banner || DEFAULT_BANNER;
  const pixel = avatarSrc === SKIN_AVATAR || avatarSrc.startsWith("https://mc-heads.net/") ? "pixelated" : "auto";
  const dirty = JSON.stringify(d) !== JSON.stringify(saved);

  function set(patch: Partial<Profile>) {
    setD(value => ({ ...value, ...patch }));
    setStatus("");
    setFailed(false);
  }

  async function pick(e: ChangeEvent<HTMLInputElement>, kind: "avatar" | "banner") {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || busy) return;
    setBusy(true);
    try {
      if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) throw new Error("Choose a JPG, PNG or WebP image.");
      if (file.size > 8_000_000) throw new Error("Choose an image under 8 MB.");
      const image = await readImage(file, kind === "avatar" ? 256 : 1500, kind === "avatar" ? 256 : 500);
      set({ [kind]: image });
    } catch (error) {
      setFailed(true);
      setStatus((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!saved || busy) return;
    setStatus("");
    setFailed(false);
    setBusy(true);
    try {
      const profile = { ...d, name: d.name.trim(), links: { ...d.links } };
      if (!profile.name) throw new Error("Enter a display name.");
      if (!/^[a-z0-9_]{3,20}$/.test(profile.handle)) throw new Error("Use 3–20 letters, numbers or underscores for your handle.");
      for (const site of Object.keys(profile.links) as (keyof Profile["links"])[]) {
        const value = profile.links[site].trim();
        if (!value) { profile.links[site] = ""; continue; }
        try {
          const url = new URL(value.includes("://") ? value : `https://${value}`);
          if (!["https:", "http:"].includes(url.protocol) || !url.hostname.includes(".") || url.username || url.password || url.href.length > 120) throw new Error();
          profile.links[site] = url.href;
        } catch {
          throw new Error(`Enter a valid ${site} link (120 characters or fewer).`);
        }
      }
      await api("/kv/profile", { method: "PUT", body: profile });
      setSaved(profile);
      setD(profile);
      setStatus("Saved");
    } catch (error) {
      setFailed(true);
      setStatus((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const cancel = () => { if (saved) setD(saved); setStatus(""); setFailed(false); };
  if (!saved) return <p role="status">{status || "Loading profile…"} {failed && <button type="button" style={BTN} onClick={() => setAttempt(value => value + 1)}>Try again</button>}</p>;

  return (
    <>
      <div style={{display: "flex", flexDirection: "column", gap: "40px", paddingTop: "16px"}}><section style={{paddingTop: "24px", display: "flex", gap: "48px", alignItems: "flex-start"}}><div style={{width: "200px", flex: "none", display: "flex", flexDirection: "column", gap: "4px"}}><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "#19191C", color: "#EDEDEF", textDecoration: "none"}} to="/edit-profile">{"Profile"}</Link><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "transparent", color: "#8E8E96", textDecoration: "none"}} to="/link-game">{"Game profiles"}</Link><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "transparent", color: "#8E8E96", textDecoration: "none"}} to="/skin">{"Skin"}</Link><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "transparent", color: "#8E8E96", textDecoration: "none"}} to="/security">{"Login & security"}</Link><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "transparent", color: "#8E8E96", textDecoration: "none"}} to="/connected">{"Connected apps"}</Link><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "transparent", color: "#8E8E96", textDecoration: "none"}} to="/notifs">{"Notifications"}</Link><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "transparent", color: "#8E8E96", textDecoration: "none"}} to="/trust">{"Account standing"}</Link></div><fieldset disabled={busy} style={{flex: "1", maxWidth: "640px", display: "flex", flexDirection: "column", gap: "22px", margin: 0, padding: 0, border: 0, minWidth: 0}}><div style={{fontSize: "26px", fontWeight: "800"}}>{"Profile"}</div>{" "}<div style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{"Banner"}</span><div style={{display: "flex", flexDirection: "column", gap: "10px"}}><div style={{position: "relative", height: "140px", borderRadius: "14px", overflow: "hidden", background: d.bannerColor}}>{bannerSrc && <img src={bannerSrc} alt="" aria-hidden="true" style={{position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "cover", objectPosition: "center 60%"}} />}<span style={{position: "absolute", right: "10px", bottom: "10px", display: "flex", gap: "6px"}}><button type="button" disabled={busy} onClick={() => bannerFile.current?.click()} style={BTN}>{"Change"}</button>{bannerSrc && <button type="button" onClick={() => set({ banner: null })} style={BTN}>{"Remove"}</button>}</span></div><div role="radiogroup" aria-label="Banner color" style={{display: "flex", gap: "8px", alignItems: "center"}}><span style={{fontSize: "12px", color: "#8E8E96"}}>{"Or a color:"}</span>{COLORS.map((c) => (
          <button key={c} type="button" role="radio" aria-checked={d.bannerColor === c} aria-label={c} onClick={() => set({ bannerColor: c, banner: null })} style={{width: "28px", height: "28px", borderRadius: "8px", background: c, boxShadow: d.bannerColor === c ? "0 0 0 2px #EDEDEF" : "none", border: "0", padding: "0", cursor: "pointer"}} />
        ))}</div></div><span style={{fontSize: "12px", color: "#8E8E96"}}>{"1500 × 500 · JPG, PNG or WebP"}</span></div>{" "}
      <div style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{"Avatar"}</span><div style={{display: "flex", alignItems: "center", gap: "16px"}}><img src={avatarSrc} alt="" width="72" height="72" style={{width: "72px", height: "72px", flex: "none", borderRadius: "4px", imageRendering: pixel, objectFit: "cover"}} /><div style={{display: "flex", gap: "8px"}}><button type="button" disabled={busy} onClick={() => avatarFile.current?.click()} style={BTN}>{"Upload"}</button><button type="button" onClick={() => set({ avatar: `https://mc-heads.net/avatar/${encodeURIComponent(name)}/128` })} style={BTN}>{"Use Minecraft skin"}</button>{user?.avatar && avatarSrc !== user.avatar && <button type="button" onClick={() => set({ avatar: "" })} style={BTN}>{"Use Discord avatar"}</button>}</div></div><span style={{fontSize: "12px", color: "#8E8E96"}}>{"Shown on Playmn pages. Game pages use that game's skin or avatar."}</span></div>{" "}
      <input ref={bannerFile} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => void pick(e, "banner")} />
      <input ref={avatarFile} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => void pick(e, "avatar")} />
      <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px"}}><label style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{"Display name"}</span><input className="design-input" value={d.name} maxLength={32} onChange={(e) => set({ name: e.target.value })} style={{...FIELD, padding: "10px 12px"}} /></label><label style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{"Handle"}</span><span style={{...FIELD, fontFamily: "'JetBrains Mono', ui-monospace, monospace", padding: "10px 12px"}}><span style={{color: "#8E8E96"}}>{"@"}</span><input className="design-input" value={d.handle} maxLength={20} onChange={(e) => set({ handle: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "") })} style={{flex: "1", minWidth: "0", border: "0", outline: "0", background: "transparent", color: "#EDEDEF", font: "inherit"}} /></span><span style={{fontSize: "12px", color: "#8E8E96"}}>{"Change once every 30 days · old handle kept in history"}</span></label></div>{" "}
      <label style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{"Bio"}</span><textarea className="design-input" value={d.bio} maxLength={160} onChange={(e) => set({ bio: e.target.value })} style={{...FIELD, minHeight: "84px", padding: "10px 12px", resize: "none", lineHeight: "normal", display: "block"}} /><span style={{fontSize: "12px", color: "#8E8E96"}}>{`${d.bio.length} / 160`}</span></label>{" "}
      <div style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{"Featured game profile"}</span><div role="radiogroup" aria-label="Featured game profile" style={{display: "flex", gap: "8px", flexWrap: "wrap"}}>{GAMES.map((g) => (
          <button key={g.name} type="button" role="radio" aria-checked={d.featured === g.name} onClick={() => set({ featured: g.name })} style={{display: "inline-flex", alignItems: "center", gap: "8px", height: "40px", padding: "0 12px", borderRadius: "10px", border: d.featured === g.name ? "1px solid #4F5BEA" : "1px solid #2A2A2F", background: d.featured === g.name ? "#4F5BEA14" : "transparent", fontSize: "13px", color: "#EDEDEF", cursor: "pointer", boxSizing: "content-box"}}><img src={g.icon} alt="" width="22" height="22" style={{width: "22px", height: "22px", borderRadius: "5px", flex: "none", objectFit: "cover", display: "block"}} />{g.name}</button>
        ))}</div><span style={{fontSize: "12px", color: "#8E8E96"}}>{"Shown first on your profile"}</span></div>{" "}
      <div style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{"Links"}</span><div style={{display: "flex", flexDirection: "column", gap: "8px"}}>{(["YouTube", "Twitch", "TikTok"] as const).map((site) => (
          <label key={site} style={{display: "grid", gridTemplateColumns: "110px 1fr", gap: "10px", alignItems: "center"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{site}</span><input className="design-input" placeholder="Add link" value={d.links[site]} onChange={(e) => set({ links: { ...d.links, [site]: e.target.value } })} style={{...FIELD, padding: "10px 12px"}} /></label>
        ))}</div></div>{" "}
      <div>{TOGGLES.map(([key, title, help]) => (
        <div key={key} style={{display: "flex", alignItems: "center", gap: "14px", padding: "14px 0", borderTop: "1px solid #19191C"}}><div style={{flex: "1"}}><div style={{fontSize: "14px"}}>{title}</div><div style={{fontSize: "12px", color: "#8E8E96"}}>{help}</div></div><button type="button" role="switch" aria-checked={key === "showHistory" ? false : d[key]} disabled={key === "showHistory"} aria-label={title} onClick={() => set({ [key]: !d[key] })} style={{display: "inline-block", width: "40px", height: "22px", borderRadius: "11px", background: key !== "showHistory" && d[key] ? "#4F5BEA" : "#2A2A2F", position: "relative", flex: "none", border: "0", padding: "0", cursor: "pointer"}}><span style={{position: "absolute", top: "3px", ...(key !== "showHistory" && d[key] ? { right: "3px" } : { left: "3px" }), width: "16px", height: "16px", borderRadius: "50%", background: "#FFFFFF"}} /></button></div>
      ))}</div>{" "}
      <div style={{display: "flex", gap: "8px", justifyContent: "flex-end", alignItems: "center"}}>{status && <span role="status" style={{fontSize: "13px", color: failed ? "#FF8A5B" : "#4ADE80", marginRight: "auto"}}>{status}</span>}{user && <Link to={`/u/${user.name}`} style={{...BTN, textDecoration: "none", display: "inline-flex", alignItems: "center"}}>{"View profile"}</Link>}<button type="button" onClick={cancel} disabled={busy || !dirty} style={{...BTN, opacity: dirty ? 1 : 1}}>{"Cancel"}</button><button type="button" onClick={save} disabled={busy || !dirty} style={{height: "44px", padding: "0 18px", borderRadius: "10px", background: "#4F5BEA", color: "#FFF", fontSize: "14px", fontWeight: "600", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "8px", border: "0", cursor: "pointer"}}>{busy ? "Working…" : "Save"}</button></div></fieldset>
    <div style={{width: "320px", flex: "none", display: "flex", flexDirection: "column", gap: "10px"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{"Preview"}</span><div style={{borderRadius: "18px", background: "#141417", overflow: "hidden"}}><div style={{position: "relative", height: "90px", background: d.bannerColor}}>{bannerSrc && <img src={bannerSrc} alt="" aria-hidden="true" style={{position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "cover", objectPosition: "center 60%"}} />}</div><div style={{padding: "0 22px 22px", display: "flex", flexDirection: "column", gap: "14px", marginTop: "-28px", position: "relative"}}><div style={{display: "flex", flexDirection: "column", gap: "10px"}}><span style={{display: "flex", alignSelf: "flex-start", borderRadius: "12px", boxShadow: "0 0 0 3px #141417"}}><img src={avatarSrc} alt="" width="56" height="56" style={{width: "56px", height: "56px", flex: "none", borderRadius: "4px", imageRendering: pixel, objectFit: "cover"}} /></span><div><div style={{fontSize: "18px", fontWeight: "700"}}>{d.name || "Your name"}</div><div style={{fontSize: "12px", color: "#8E8E96"}}>{`@${d.handle}`}</div></div></div>{d.bio && <div style={{fontSize: "13px", lineHeight: "1.5", whiteSpace: "pre-wrap"}}>{d.bio}</div>}<div style={{display: "flex", alignItems: "center", gap: "10px", paddingTop: "12px", borderTop: "1px solid #19191C"}}><img src={game.icon} alt="" width="32" height="32" style={{width: "32px", height: "32px", borderRadius: "8px", flex: "none", objectFit: "cover", display: "block"}} /><div><div style={{fontSize: "14px"}}>{game.name}</div><div style={{fontSize: "12px", color: "#8E8E96"}}>{game.meta}</div></div></div>{d.showOnline && <div style={{fontSize: "12px", color: "#4ADE80"}}>{"● Online · Minecraft · Cubiq"}</div>}</div></div></div></section></div>{" "}
    </>
  );
}
