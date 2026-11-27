import { useEffect, useRef } from "react";

// Draws the front or back of a Minecraft skin texture (64×64 PNG) as a flat, pixelated figure,
// 16 × 32 skin pixels: head 8, body 12, legs 12. Slim models have 3-pixel-wide arms.
type Rect = [sx: number, sy: number, w: number, h: number, dx: number, dy: number];

function parts(view: "front" | "back", slim: boolean): Rect[] {
  const a = slim ? 3 : 4;
  if (view === "front") {
    return [
      [8, 8, 8, 8, 4, 0], [40, 8, 8, 8, 4, 0],                 // head, hat
      [20, 20, 8, 12, 4, 8], [20, 36, 8, 12, 4, 8],            // body, jacket
      [44, 20, a, 12, 4 - a, 8], [44, 36, a, 12, 4 - a, 8],    // right arm, sleeve
      [36, 52, a, 12, 12, 8], [52, 52, a, 12, 12, 8],          // left arm, sleeve
      [4, 20, 4, 12, 4, 20], [4, 36, 4, 12, 4, 20],            // right leg, pants
      [20, 52, 4, 12, 8, 20], [4, 52, 4, 12, 8, 20],           // left leg, pants
    ];
  }
  // Back view: the figure is turned around, so left limbs are on the viewer's left.
  return [
    [24, 8, 8, 8, 4, 0], [56, 8, 8, 8, 4, 0],
    [32, 20, 8, 12, 4, 8], [32, 36, 8, 12, 4, 8],
    [40 + a, 52, a, 12, 4 - a, 8], [56 + a, 52, a, 12, 4 - a, 8],   // left arm, sleeve
    [48 + a, 20, a, 12, 12, 8], [48 + a, 36, a, 12, 12, 8],         // right arm, sleeve
    [28, 52, 4, 12, 4, 20], [12, 52, 4, 12, 4, 20],                 // left leg, pants
    [12, 20, 4, 12, 8, 20], [12, 36, 4, 12, 8, 20],                 // right leg, pants
  ];
}

export function SkinRender({ src, view, slim, height }: { src: string; view: "front" | "back"; slim: boolean; height: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      const c = ref.current;
      if (!c) return;
      const ctx = c.getContext("2d")!;
      ctx.clearRect(0, 0, 16, 32);
      ctx.imageSmoothingEnabled = false;
      for (const [sx, sy, w, h, dx, dy] of parts(view, slim)) ctx.drawImage(img, sx, sy, w, h, dx, dy, w, h);
    };
    img.src = src;
  }, [src, view, slim]);
  return <canvas ref={ref} width={16} height={32} role="img" aria-label={`Skin, ${view}`} style={{height: `${height}px`, width: `${height / 2}px`, imageRendering: "pixelated", display: "block", flex: "none"}} />;
}
