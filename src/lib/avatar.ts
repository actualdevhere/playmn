// Avatars: a Discord picture when the player has one, otherwise the Minecraft head.
export const SKIN_AVATAR = "/blob/b10fc9c45160663da0fe5cef7fd93fa4.png";
export const DEFAULT_BANNER = "/blob/7a8e310191519f54957ac5f25b177bbd.jpg";

/** Image src and style for an avatar; the pixel-art head stays crisp, photos stay smooth. */
export function avatar(url?: string | null) {
  const src = url || SKIN_AVATAR;
  return { src, style: { imageRendering: src === SKIN_AVATAR ? "pixelated" : "auto", objectFit: "cover" } as const };
}
