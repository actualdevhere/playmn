// The new-post dialog, from the design's composer board (its frame and styles), posting for real:
// a server of yours (or none), a category, your own pictures, a poll with your options, or an LFG.
import { useEffect, useState, type CSSProperties } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Select } from "./select";
import { CATEGORY_LABEL, type ApiPost, type Attach } from "../data/posts";
import { FEED_ICONS } from "./feed-icons";
import { api } from "../lib/api";
import { avatar } from "../lib/avatar";
import { loginPath, useSession } from "../lib/session";
import { readImage } from "../screens/OwnerBranding";

type ForumServer = { name: string; slug: string; logo: string | null; accent: string };
const tool: CSSProperties = {height: "36px", padding: "0 10px", borderRadius: "10px", display: "flex", alignItems: "center", gap: "6px", fontSize: "13px", color: "#8E8E96", border: "0", cursor: "pointer", background: "transparent"};
const removeBtn: CSSProperties = {position: "absolute", top: "8px", right: "8px", width: "26px", height: "26px", borderRadius: "50%", background: "rgba(10,10,11,.75)", display: "flex", alignItems: "center", justifyContent: "center", border: "0", cursor: "pointer", color: "inherit"};
const pill: CSSProperties = {position: "relative", alignSelf: "flex-start", height: "30px", padding: "0 10px", borderRadius: "15px", background: "#19191C", fontSize: "13px", display: "inline-flex", alignItems: "center", gap: "6px"};
const field: CSSProperties = {height: "36px", padding: "0 10px", borderRadius: "8px", background: "#222226", border: "0", outline: "0", color: "#EDEDEF", fontSize: "13px", fontFamily: "inherit", minWidth: "0"};

export function Composer({ server: fixedServer, category: startCategory = "general", allowed, startWithPoll = false, onClose, onPosted }: { server?: ForumServer; category?: string; allowed?: string[]; startWithPoll?: boolean; onClose?: () => void; onPosted?: (p: ApiPost) => void }) {
  const navigate = useNavigate();
  const { user } = useSession();
  const [error, setError] = useState("");
  const [servers, setServers] = useState<ForumServer[]>(fixedServer ? [fixedServer] : []);
  const [server, setServer] = useState(fixedServer?.slug ?? "");
  const [category, setCategory] = useState(startCategory);
  const [text, setText] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [attach, setAttach] = useState<Attach>(startWithPoll ? "poll" : startCategory === "lfg" ? "lfg" : null);
  const [options, setOptions] = useState(["", ""]);
  const [lfg, setLfg] = useState({ mode: "", need: "", when: "" });
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (!fixedServer && user) api<{ mine: ForumServer[]; active: ForumServer[] }>("/posts/servers").then((r) => setServers([...r.mine, ...r.active])).catch(() => {}); }, [fixedServer, user]);
  const cur = servers.find((s) => s.slug === server);
  const lfgLine = [lfg.mode && `Mode: ${lfg.mode}`, lfg.need && `Need: ${lfg.need}`, lfg.when && `When: ${lfg.when}`].filter(Boolean).join(" · ");
  const pollOk = attach !== "poll" || options.filter((o) => o.trim()).length >= 2;
  const canPost = !busy && !uploading && pollOk && (text.trim().length > 0 || images.length > 0 || (attach === "lfg" && !!lfgLine));
  const addMedia = () => {
    if (images.length >= 4 || uploading) return;
    const input = document.createElement("input");
    input.type = "file"; input.accept = "image/png,image/jpeg,image/webp"; input.multiple = true;
    input.onchange = async () => {
      const files = [...(input.files ?? [])].slice(0, 4 - images.length);
      setUploading(true); setError("");
      try {
        for (const f of files) {
          const data = await readImage(f, 1600, 1600);
          const r = await api<{ url: string }>("/uploads", { body: { image: data } });
          setImages((xs) => [...xs, r.url].slice(0, 4));
        }
      } catch (e) { setError((e as Error).message); } finally { setUploading(false); }
    };
    input.click();
  };
  const post = () => {
    if (!user) { navigate(loginPath()); return; }
    setBusy(true); setError("");
    const body = { text: attach === "lfg" && lfgLine ? `${text.trim()}${text.trim() ? "\n" : ""}${lfgLine}` : text.trim(), server: server || null, category: attach === "lfg" ? "lfg" : category, images, attach,
      poll: attach === "poll" ? options.map((o) => o.trim()).filter(Boolean) : undefined };
    api<{ post: ApiPost }>("/posts", { body })
      .then((r) => { if (onPosted) onPosted(r.post); else navigate(`/p/${r.post.id}`); })
      .catch((e: Error) => setError(e.message)).finally(() => setBusy(false));
  };
  const cats = Object.entries(CATEGORY_LABEL).filter(([k]) => k !== "lfg" && (allowed ? allowed.includes(k) : k !== "appeals" || server));
  return (
    <div role="dialog" aria-label="New post" style={{width: "600px", maxWidth: "100%", borderRadius: "20px", background: "#121214", boxShadow: "0 30px 80px rgba(0,0,0,.7)", overflow: "hidden"}}>
      <div style={{height: "56px", padding: "0 20px", display: "flex", alignItems: "center", gap: "10px"}}><span style={{flex: "1", fontSize: "16px", fontWeight: "700"}}>{"New post"}</span><Link to="/feed" onClick={(e) => { if (onClose) { e.preventDefault(); onClose(); } }} aria-label="Close" style={{display: "flex", color: "inherit"}}><svg style={{transform: "rotate(45deg)"}} width="18" height="18" viewBox="0 0 24 24" fill="#8E8E96" aria-hidden="true"><path d="M12 4v16M4 12h16" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg></Link></div>
      <div style={{padding: "4px 20px 16px", display: "flex", gap: "14px"}}>
        <img src={avatar(user?.avatar).src} alt="" width="40" height="40" style={{width: "40px", height: "40px", flex: "none", borderRadius: "4px", ...avatar(user?.avatar).style}} />
        <div style={{flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "12px"}}>
          <div style={{display: "flex", gap: "6px", flexWrap: "wrap"}}>
            <span style={pill}>{cur?.logo ? <img src={cur.logo} alt="" width="16" height="16" style={{width: "16px", height: "16px", flex: "none", objectFit: "contain"}} /> : cur ? <span style={{width: "16px", height: "16px", borderRadius: "4px", background: cur.accent, fontSize: "9px", fontWeight: "800", display: "flex", alignItems: "center", justifyContent: "center"}}>{cur.name[0]}</span> : null}{cur?.name ?? "No server"}{!fixedServer && <><svg width="12" height="12" viewBox="0 0 24 24" fill="#8E8E96" style={{color: "#8E8E96", flex: "none"}} aria-hidden="true"><path d="M12 4v15M6 13.5l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" /></svg><Select overlay aria-label="Post to" value={server} onChange={setServer} options={[{ value: "", label: "No server (whole network)" }, ...servers.map((s) => ({ value: s.slug, label: s.name }))]} /></>}</span>
            {attach !== "lfg" && <span style={pill}>{CATEGORY_LABEL[category] ?? "General"}<svg width="12" height="12" viewBox="0 0 24 24" fill="#8E8E96" style={{color: "#8E8E96", flex: "none"}} aria-hidden="true"><path d="M12 4v15M6 13.5l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" /></svg><Select overlay aria-label="Category" value={category} onChange={setCategory} options={cats.map(([value, label]) => ({ value, label }))} /></span>}
          </div>
          <textarea autoFocus className="design-input" aria-label="Post text" placeholder={attach === "poll" ? "Ask a question…" : attach === "lfg" ? "What are you playing?" : "What's happening?"} value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} rows={Math.min(10, text.split("\n").length)} style={{minHeight: "40px", fontSize: "17px", lineHeight: "1.5", color: "#EDEDEF", border: "0", outline: "0", background: "transparent", resize: "none", fontFamily: "inherit", width: "100%", display: "block"}} />
          {images.length > 0 && <div style={{display: "grid", gridTemplateColumns: `repeat(${Math.min(images.length, 2)}, minmax(0, 1fr))`, gridAutoRows: "minmax(0, 1fr)", gap: "6px", height: "170px"}}>{images.map((src, i) => (
            <div key={i} style={{position: "relative", borderRadius: "12px", overflow: "hidden", gridColumn: images.length === 3 && i === 2 ? "1 / -1" : undefined}}><img src={src} alt="" aria-hidden="true" style={{position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "cover"}} /><button type="button" aria-label="Remove picture" onClick={() => setImages(images.filter((_, j) => j !== i))} style={removeBtn}><svg style={{transform: "rotate(45deg)"}} width="12" height="12" viewBox="0 0 24 24" fill="#8E8E96" aria-hidden="true"><path d="M12 4v16M4 12h16" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg></button></div>))}</div>}
          {attach === "poll" && <div style={{position: "relative", padding: "14px", borderRadius: "14px", background: "#19191C", display: "flex", flexDirection: "column", gap: "8px"}}>
            <button type="button" aria-label="Remove poll" onClick={() => setAttach(null)} style={removeBtn}><svg style={{transform: "rotate(45deg)"}} width="12" height="12" viewBox="0 0 24 24" fill="#8E8E96" aria-hidden="true"><path d="M12 4v16M4 12h16" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg></button>
            <span style={{fontSize: "14px", fontWeight: "600"}}>{"Poll"}</span>
            {options.map((o, i) => <input key={i} className="design-input" aria-label={`Option ${i + 1}`} placeholder={`Option ${i + 1}`} value={o} maxLength={60} onChange={(e) => setOptions(options.map((x, j) => (j === i ? e.target.value : x)))} style={{...field, width: "100%", boxSizing: "border-box"}} />)}
            {options.length < 4 && <button type="button" onClick={() => setOptions([...options, ""])} style={{...tool, alignSelf: "flex-start", padding: "0"}}>{FEED_ICONS.Plus}{"Add option"}</button>}
          </div>}
          {attach === "lfg" && <><div style={{position: "relative", padding: "14px", borderRadius: "14px", background: "#19191C", display: "flex", flexDirection: "column", gap: "10px"}}>
            <button type="button" aria-label="Remove LFG" onClick={() => setAttach(null)} style={removeBtn}><svg style={{transform: "rotate(45deg)"}} width="12" height="12" viewBox="0 0 24 24" fill="#8E8E96" aria-hidden="true"><path d="M12 4v16M4 12h16" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg></button>
            <div style={{display: "flex", alignItems: "center", gap: "8px"}}><span style={{height: "24px", padding: "0 10px", borderRadius: "12px", background: "#4ADE8022", color: "#4ADE80", fontSize: "12px", fontWeight: "600", display: "inline-flex", alignItems: "center"}}>{"LFG"}</span><span style={{fontSize: "14px", fontWeight: "600"}}>{"Looking for group"}</span></div>
            <div style={{display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "6px"}}>
              <input className="design-input" aria-label="Mode" placeholder="Mode (Bedwars duos)" value={lfg.mode} maxLength={40} onChange={(e) => setLfg({ ...lfg, mode: e.target.value })} style={field} />
              <input className="design-input" aria-label="Players needed" placeholder="Need (2 players)" value={lfg.need} maxLength={30} onChange={(e) => setLfg({ ...lfg, need: e.target.value })} style={field} />
              <input className="design-input" aria-label="When" placeholder="When (tonight 21:00)" value={lfg.when} maxLength={30} onChange={(e) => setLfg({ ...lfg, when: e.target.value })} style={field} />
            </div>
          </div><span style={{fontSize: "12px", color: "#8E8E96"}}>{"Players reply or message you to join."}</span></>}
        </div>
      </div>
      <div className="composer-bar" style={{minHeight: "60px", padding: "0 12px 0 64px", borderTop: "1px solid #19191C", display: "flex", alignItems: "center", flexWrap: "wrap", gap: "4px"}}>
        <div style={{display: "flex", alignItems: "center", gap: "4px"}}>
          <button type="button" title="Add pictures" aria-pressed={images.length > 0} disabled={images.length >= 4 || uploading} onClick={addMedia} style={tool}><svg width="17" height="17" viewBox="0 0 24 24" fill="#8E8E96" style={{color: "#8E8E96", flex: "none"}} aria-hidden="true"><path fillRule="evenodd" d="M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Zm2.5 3.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM5 17.5 9.5 13l3 3 3-4 3.5 5.5Z" /></svg>{uploading ? "Uploading…" : "Media"}</button>
          <button type="button" title="Poll" aria-pressed={attach === "poll"} onClick={() => setAttach(attach === "poll" ? null : "poll")} style={tool}><svg width="17" height="17" viewBox="0 0 24 24" fill="#8E8E96" style={{color: "#8E8E96", flex: "none"}} aria-hidden="true"><rect x="3" y="12" width="4.5" height="9" rx="1.6" /><rect x="9.75" y="7" width="4.5" height="14" rx="1.6" /><rect x="16.5" y="3" width="4.5" height="18" rx="1.6" /></svg>{"Poll"}</button>
          {(!allowed || allowed.includes("lfg")) && <button type="button" title="LFG" aria-pressed={attach === "lfg"} onClick={() => setAttach(attach === "lfg" ? null : "lfg")} style={tool}><svg width="17" height="17" viewBox="0 0 24 24" fill="#8E8E96" style={{color: "#8E8E96", flex: "none"}} aria-hidden="true"><circle cx="9" cy="8" r="4" /><path d="M2 19.5C2 16 5 13.5 9 13.5s7 2.5 7 6a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 2 19.5Z" /><circle cx="17" cy="8.5" r="3" opacity=".55" /><path d="M17.5 13.6c2.7.4 4.5 2.4 4.5 5.4a1.5 1.5 0 0 1-1.5 1.5h-2.6c.1-.3.1-.6.1-1 0-2.3-.9-4.3-2.5-5.7.6-.2 1.3-.2 2-.2Z" opacity=".55" /></svg>{"LFG"}</button>}
        </div>
        <span style={{flex: "1"}} />
        <span role="status" style={{fontSize: "12px", color: error ? "#FF8A5B" : "#8E8E96", marginRight: "12px"}}>{error || (images.length > 0 ? `${images.length} / 4 pictures` : "")}</span>
        <button type="button" disabled={!canPost} onClick={post} style={{height: "44px", padding: "0 18px", borderRadius: "10px", background: "#4F5BEA", opacity: canPost ? "1" : ".45", color: "#FFF", fontSize: "14px", fontWeight: "600", display: "inline-flex", alignItems: "center", gap: "8px", border: "0", cursor: canPost ? "pointer" : "default"}}>{busy ? "Posting…" : "Post"}</button>
      </div>
    </div>
  );
}
