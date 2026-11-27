// Sample network data from the design. Swap for API data when the backend exists.
export type Server = {
  name: string;
  logo?: string;
  cover: string;
  coverPos: string;
  tags: string[];
  version: string;
  online: number;
  players: number;
  ip: string;
  verified?: boolean;
};

const night = "/blob/7a8e310191519f54957ac5f25b177bbd.jpg";
const day = "/blob/4c3ab044d482a0e3b14c803ef4918413.jpg";

// In the design's ranking order.
export const servers: Server[] = [
  { name: "Cubiq", logo: "/blob/1e0fdea943a96f6d38a96275ae9d67fd.png", cover: night, coverPos: "center 60%", tags: ["Survival", "Faction", "Economy"], version: "1.21+", online: 214, players: 12480, ip: "play.cubiq.net", verified: true },
  { name: "Khaan PvP", cover: night, coverPos: "80% 40%", tags: ["PvP", "Ranked", "Events"], version: "1.21+", online: 121, players: 6210, ip: "play.khaanpvp.mn", verified: true },
  { name: "Mongol Bedwars", cover: day, coverPos: "30% 40%", tags: ["Bedwars", "Minigames"], version: "1.8–1.21", online: 148, players: 9804, ip: "play.mongolbedwars.mn" },
  { name: "Steppe Craft", cover: day, coverPos: "70% 50%", tags: ["Survival", "Economy"], version: "1.21+", online: 96, players: 3120, ip: "play.steppecraft.mn" },
  { name: "Altai SMP", cover: day, coverPos: "60% 30%", tags: ["SMP", "Vanilla"], version: "1.21+", online: 58, players: 1940, ip: "play.altaismp.mn" },
  { name: "Gobi Skyblock", cover: night, coverPos: "20% 70%", tags: ["Skyblock"], version: "1.20+", online: 37, players: 2310, ip: "play.gobiskyblock.mn" },
];
