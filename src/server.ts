// Server facts shown across the site. Replace with live data when an API exists.
export const server = {
  name: "Cubiq",
  ip: "play.cubiq.net",
  online: 214,
  slots: 500,
  tps: "19.9",
  uptime: "12d 4h",
  bedrockPort: "19132",
  versions: "Java & Bedrock 1.21",
  tagline: "Vanilla semi-anarchy with an economy. No pay-to-win.",
  discordUrl: "#",
};

export function copyIp() {
  navigator.clipboard?.writeText(server.ip).catch(() => {});
}
