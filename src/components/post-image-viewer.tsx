import { useEffect, useRef } from "react";

const button = {
  display: "inline-grid", placeItems: "center", width: 44, height: 44, border: 0,
  borderRadius: 10, background: "#19191C", color: "#EDEDEF", cursor: "pointer",
};

export function PostImageViewer({ images, index, onSelect, onClose }: {
  images: string[]; index: number; onSelect: (index: number) => void; onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => el?.close();
  }, []);

  return (
    <dialog ref={dialog} aria-label="Post pictures" onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}
      onKeyDown={event => {
        if (event.key === "ArrowLeft" && index > 0) onSelect(index - 1);
        if (event.key === "ArrowRight" && index < images.length - 1) onSelect(index + 1);
      }}
      style={{padding: 0, width: "min(920px, calc(100% - 24px))", maxWidth: "none", border: "1px solid #222226", borderRadius: 12, background: "#121214", color: "#EDEDEF"}}>
      <style>{"dialog[aria-label='Post pictures']::backdrop { background: rgba(10,10,11,.86); }"}</style>
      <div style={{padding: 10}}>
        <div style={{display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, paddingBottom: 8}}>
          <span role="status" style={{fontSize: 13, color: "#AAAAB2"}}>Picture {index + 1} of {images.length}</span>
          <button type="button" autoFocus aria-label="Close pictures" onClick={onClose} style={button}>
            <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="m6 6 12 12M18 6 6 18" /></svg>
          </button>
        </div>
        <img src={images[index]} alt={`Post picture ${index + 1}`} style={{display: "block", width: "100%", maxHeight: "min(68dvh, 680px)", objectFit: "contain", background: "#0A0A0B", borderRadius: 8}} />
        {images.length > 1 && <div style={{display: "flex", justifyContent: "space-between", gap: 8, paddingTop: 8}}>
          {[-1, 1].map(step => {
            const next = index + step;
            const disabled = next < 0 || next >= images.length;
            return <button key={step} type="button" aria-label={step < 0 ? "Previous picture" : "Next picture"}
              disabled={disabled} onClick={() => onSelect(next)} style={{...button, opacity: disabled ? 0.4 : 1}}>
              <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                <path d={step < 0 ? "m15 6-6 6 6 6" : "m9 6 6 6-6 6"} />
              </svg>
            </button>;
          })}
        </div>}
      </div>
    </dialog>
  );
}
