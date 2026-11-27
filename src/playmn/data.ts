// Sample network data from the design. Replace with API data later.
export type Server = {
  name: string; letter?: string; logo?: string; online: number; players: string; tags: string[];
  version: string; ip: string; verified?: boolean; img: string; pos: string; blurb: string;
};

export const servers: Server[] = [
  { name: "Cubiq", logo: "/img/logo.png", online: 214, players: "12,480", tags: ["Survival", "Faction", "Economy"], version: "1.21+", ip: "play.cubiq.net", verified: true, img: "/img/hero.jpg", pos: "center 60%", blurb: "Survival · Faction" },
  { name: "Khaan PvP", letter: "K", online: 121, players: "6,210", tags: ["PvP", "Ranked", "Events"], version: "1.21+", ip: "play.khaanpvp.mn", verified: true, img: "/img/hero.jpg", pos: "80% 40%", blurb: "Practice · Sword, Crystal" },
  { name: "Mongol Bedwars", letter: "M", online: 148, players: "9,804", tags: ["Bedwars", "Minigames"], version: "1.8–1.21", ip: "play.mongolbedwars.mn", img: "/img/survival.jpg", pos: "30% 40%", blurb: "Bedwars · Minigames" },
  { name: "Steppe Craft", letter: "S", online: 96, players: "3,120", tags: ["Survival", "Economy"], version: "1.21+", ip: "play.steppecraft.mn", img: "/img/survival.jpg", pos: "70% 50%", blurb: "Survival · Economy" },
  { name: "Altai SMP", letter: "A", online: 58, players: "1,940", tags: ["SMP", "Vanilla"], version: "1.21+", ip: "play.altaismp.mn", img: "/img/survival.jpg", pos: "60% 30%", blurb: "SMP · Vanilla" },
  { name: "Gobi Skyblock", letter: "G", online: 37, players: "2,310", tags: ["Skyblock"], version: "1.20+", ip: "play.gobiskyblock.mn", img: "/img/hero.jpg", pos: "20% 70%", blurb: "Skyblock" },
];

export const events = [
  { date: "Dec 1 · 20:00", name: "Sword Cup #4", server: "Khaan PvP", slots: "32 / 64" },
  { date: "Dec 5 · 18:00", name: "Build Battle", server: "Cubiq", slots: "18 / 40" },
  { date: "Dec 7 · 21:00", name: "Bedwars Duos", server: "Mongol Bedwars", slots: "12 teams" },
];

export const modes = ["Sword", "Axe", "Crystal", "UHC", "Pot", "SMP", "Mace"];

export const tierGroups = [
  { tier: 1, min: "1850+", players: [["Steve", "2,104", "HT1"], ["Steve4", "1,912", "LT1"]] },
  { tier: 2, min: "1550+", players: [["Steve7", "1,760", "HT2"], ["Steve2", "1,731", "HT2"], ["Steve9", "1,640", "LT2"]] },
  { tier: 3, min: "1300+", players: [["Steve3", "1,452", "HT3"], ["Steve5", "1,421", "HT3"], ["Steve8", "1,366", "LT3"], ["Steve6", "1,318", "LT3"]] },
  { tier: 4, min: "1100+", players: [["Steve10", "1,244", "HT4"], ["Steve11", "1,150", "LT4"], ["Steve12", "1,120", "LT4"]] },
  { tier: 5, min: "< 1100", players: [["Steve13", "1,042", "HT5"], ["Steve14", "940", "LT5"], ["Steve15", "902", "LT5"], ["Steve16", "860", "LT5"]] },
];
