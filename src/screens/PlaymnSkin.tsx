// Skin and capes. Started from the generated design page; keeps its exact styles.
import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { SkinRender } from "../components/skin-render";
import { useStored } from "../lib/store";

// The design's skins are pre-rendered images; uploaded ones are skin textures drawn by SkinRender.
type Skin = { id: string; front?: string; back?: string; texture?: string };
const DESIGN_SKINS: Skin[] = [
  { id: "steve", front: "/blob/145028b8395c70b71528e0ee994622ef.png", back: "/blob/6c908cbd045afbe44b66a4f8e0f57954.png" },
  { id: "knight", front: "/blob/dc7588d09c8a7c01f5bf2756a5986f67.png" },
  { id: "miner", front: "/blob/b8bd37c93b60184b5242084c32e3f4b1.png" },
];

export default function PlaymnSkin() {
  const file = useRef<HTMLInputElement>(null);
  const [uploaded, , saveUploaded] = useStored<Skin[]>("skin:uploaded", []);
  const [currentId, , saveCurrentId] = useStored("skin:current", "steve");
  const [slim, , saveSlim] = useStored("skin:slim", false);
  const [cape, , saveCape] = useStored("skin:cape", "beta");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const skins = [...DESIGN_SKINS, ...uploaded];
  const current = skins.find((k) => k.id === currentId) ?? skins[0];

  async function save(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setNotice("Saving…");
    try {
      await action();
      setNotice("Saved to your Playmn account.");
    } catch (error) {
      setNotice((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const upload = (file: File) => save(async () => {
    if (file.type !== "image/png" || file.size > 1_000_000) throw new Error("Choose a PNG skin under 1 MB.");
    const texture = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Couldn’t read that skin."));
      reader.readAsDataURL(file);
    });
    const image = new Image();
    image.src = texture;
    await image.decode().catch(() => { throw new Error("That file isn’t a valid PNG skin."); });
    if (image.width !== 64 || (image.height !== 64 && image.height !== 32)) throw new Error("Use a 64 × 64 or 64 × 32 PNG skin.");
    if (uploaded.length >= 2) throw new Error("Your skin library is full.");
    const id = `upload-${crypto.randomUUID()}`;
    await saveUploaded([...uploaded, { id, texture }]);
    await saveCurrentId(id);
  });
  const capeButton = (id: string) => cape === id
    ? <span style={{fontSize: "12px", color: "#4ADE80"}}>{"Wearing"}</span>
    : <button type="button" disabled={busy} onClick={() => void save(() => saveCape(id))} style={{height: "44px", padding: "0 18px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "14px", fontWeight: "500", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "8px", border: "0", cursor: "pointer"}}>{"Wear"}</button>;

  return (
    <>
      <div style={{display: "flex", flexDirection: "column", gap: "40px", paddingTop: "16px"}}><section style={{paddingTop: "24px", display: "flex", gap: "40px", alignItems: "flex-start"}}><div style={{width: "200px", flex: "none", display: "flex", flexDirection: "column", gap: "4px"}}><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "transparent", color: "#8E8E96", textDecoration: "none"}} to="/edit-profile">{"Profile"}</Link><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "transparent", color: "#8E8E96", textDecoration: "none"}} to="/link-game">{"Game profiles"}</Link><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "#19191C", color: "#EDEDEF", textDecoration: "none"}} to="/skin">{"Skin"}</Link><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "transparent", color: "#8E8E96", textDecoration: "none"}} to="/security">{"Login & security"}</Link><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "transparent", color: "#8E8E96", textDecoration: "none"}} to="/connected">{"Connected apps"}</Link><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "transparent", color: "#8E8E96", textDecoration: "none"}} to="/notifs">{"Notifications"}</Link><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "transparent", color: "#8E8E96", textDecoration: "none"}} to="/trust">{"Account standing"}</Link></div><div style={{flex: "1", display: "flex", flexDirection: "column", gap: "18px"}}><div style={{fontSize: "26px", fontWeight: "800"}}>{"Skin"}</div><div style={{position: "relative", height: "420px", borderRadius: "18px", background: "#141417", display: "flex", alignItems: "center", justifyContent: "center", gap: "72px"}}>
        {current.texture ? <><SkinRender src={current.texture} view="front" slim={slim} height={300} /><SkinRender src={current.texture} view="back" slim={slim} height={300} /></>
          : <><img src={current.front} alt="Skin, front" style={{height: "300px", width: "150px", imageRendering: "pixelated", display: "block", flex: "none"}} /><img src={current.back ?? current.front} alt="Skin, back" style={{height: "300px", width: "150px", imageRendering: "pixelated", display: "block", flex: "none"}} /></>}
        <span style={{position: "absolute", left: "18px", top: "16px", fontSize: "13px", color: "#8E8E96"}}>{"Front · Back"}</span><span role="radiogroup" aria-label="Model" style={{position: "absolute", right: "16px", top: "12px", display: "flex", gap: "6px"}}>{(["Classic", "Slim"] as const).map((m) => (
          <button key={m} type="button" role="radio" aria-checked={(m === "Slim") === slim} disabled={busy} onClick={() => void save(() => saveSlim(m === "Slim"))} style={{height: "30px", padding: "0 10px", borderRadius: "8px", fontSize: "12px", display: "flex", alignItems: "center", border: "0", cursor: "pointer", background: (m === "Slim") === slim ? "#222226" : "transparent", color: (m === "Slim") === slim ? "#EDEDEF" : "#8E8E96"}}>{m}</button>
        ))}</span></div>
      <div style={{display: "flex", gap: "8px", flexWrap: "wrap"}}><button type="button" disabled={busy || uploaded.length >= 2} onClick={() => file.current?.click()} style={{height: "44px", padding: "0 18px", borderRadius: "10px", background: "#4F5BEA", color: "#FFF", fontSize: "14px", fontWeight: "600", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "8px", border: "0", cursor: "pointer"}}>{"Upload PNG"}</button><button type="button" onClick={() => setNotice("Copying a skin from another player needs the Playmn server, which isn't connected yet.")} style={{height: "44px", padding: "0 18px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "14px", fontWeight: "500", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "8px", border: "0", cursor: "pointer"}}>{"Copy from player"}</button><button type="button" onClick={() => setNotice("Link Microsoft under Login & security first; the skin is fetched by the Playmn server once it's connected.")} style={{height: "44px", padding: "0 18px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "14px", fontWeight: "500", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "8px", border: "0", cursor: "pointer"}}>{"Use Microsoft skin"}</button><input ref={file} type="file" accept="image/png" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} /></div>
      <div role="status" style={{fontSize: "12px", color: notice ? "#FBBF24" : "#8E8E96"}}>{notice || "64 × 64 or 64 × 32 PNG · skin and cape choices apply to this Playmn preview"}</div><div style={{fontSize: "16px", fontWeight: "600", marginTop: "8px"}}>{"Your skins"}</div>
      <div style={{display: "grid", gridTemplateColumns: "repeat(5,1fr)", gap: "10px"}}>{skins.map((k) => (
        <button key={k.id} type="button" aria-pressed={k.id === currentId} aria-label={`Use skin ${k.id}`} disabled={busy} onClick={() => void save(() => saveCurrentId(k.id))} style={{height: "120px", borderRadius: "12px", background: k.id === currentId ? "#4F5BEA18" : "#1C1C21", boxShadow: k.id === currentId ? "inset 0 0 0 1px #4F5BEA" : "none", display: "flex", alignItems: "center", justifyContent: "center", border: "0", padding: "0", cursor: "pointer"}}>{k.texture ? <SkinRender src={k.texture} view="front" slim={slim} height={96} /> : <img src={k.front} alt="" style={{height: "96px", width: "48px", imageRendering: "pixelated", display: "block", flex: "none"}} />}</button>
      ))}{skins.length < 5 && <button type="button" disabled={busy || uploaded.length >= 2} onClick={() => file.current?.click()} style={{height: "120px", borderRadius: "12px", border: "1px dashed #2A2A2F", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "13px", color: "#8E8E96", background: "transparent", cursor: "pointer", boxSizing: "content-box", padding: "0"}}>{"+ Upload"}</button>}</div></div><div style={{width: "300px", flex: "none", paddingTop: "52px"}}><div style={{fontSize: "16px", fontWeight: "600", marginBottom: "4px"}}>{"Capes"}</div><div style={{fontSize: "12px", color: "#8E8E96", marginBottom: "8px"}}>{"Earned from seasons and events. Can't be bought."}</div><div style={{display: "flex", alignItems: "center", gap: "14px", padding: "12px 0", borderTop: "1px solid #19191C"}}><img src="/blob/705244e1d3f22db6ecfa9e3c91005454.png" alt="" style={{width: "22px", height: "35px", imageRendering: "pixelated", flex: "none"}} /><div style={{flex: "1"}}><div style={{fontSize: "14px"}}>{"Playmn Beta"}</div><div style={{fontSize: "12px", color: "#8E8E96"}}>{"Early players"}</div></div>{capeButton("beta")}</div><div style={{display: "flex", alignItems: "center", gap: "14px", padding: "12px 0", borderTop: "1px solid #19191C"}}><img src="/blob/c6124fd799234aa495b1166f02ea54f6.png" alt="" style={{width: "22px", height: "35px", imageRendering: "pixelated", flex: "none"}} /><div style={{flex: "1"}}><div style={{fontSize: "14px"}}>{"Season 2 · Top 3"}</div><div style={{fontSize: "12px", color: "#8E8E96"}}>{"Cubiq · Balance"}</div></div>{capeButton("season2")}</div><div style={{display: "flex", alignItems: "center", gap: "14px", padding: "12px 0", borderTop: "1px solid #19191C"}}><span style={{width: "22px", height: "35px", borderRadius: "3px", background: "#B8442E", flex: "none"}} /><div style={{flex: "1"}}><div style={{fontSize: "14px"}}>{"Build Battle winner"}</div><div style={{fontSize: "12px", color: "#8E8E96"}}>{"Nov cup"}</div></div>{capeButton("build-battle")}</div><div style={{display: "flex", alignItems: "center", gap: "14px", padding: "12px 0", borderTop: "1px solid #19191C", opacity: ".45"}}><span style={{width: "22px", height: "35px", borderRadius: "3px", background: "#2A2A2F", flex: "none"}} /><div style={{flex: "1"}}><div style={{fontSize: "14px"}}>{"Season 3 · Top 3"}</div><div style={{fontSize: "12px", color: "#8E8E96"}}>{"Not earned yet"}</div></div></div></div></section></div>{" "}
    </>
  );
}
