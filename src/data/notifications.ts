// Notifications sample data (the design's). Read state is per account (useStored "notifs:read").
export const CATS = ["All", "Ranked", "Achievements", "Forum", "Servers"] as const;
export type Cat = (typeof CATS)[number];
export type Notif = { id: string; cat: Exclude<Cat, "All">; group: "Today" | "Earlier"; icon?: string; title: string; detail: string; time: string; unread: boolean; to: string };

// The design's notifications. Fragments of a reply have no icon image (drawn as a speech bubble).
export const NOTIFS: Notif[] = [
  { id: "match", cat: "Ranked", group: "Today", icon: "/blob/b884de1daa24b6f9aeb4d49e06934ade.png", title: "Match found vs Steve4", detail: "Ranked · Sword · accepted", time: "2 min", unread: true, to: "/in-game" },
  { id: "dragon", cat: "Achievements", group: "Today", icon: "/blob/6f3871242fbb5f4377a05476a767c4b9.png", title: "You unlocked Dragon slayer", detail: "Cubiq · 11% of players have it", time: "1 h", unread: true, to: "/profile-overview" },
  { id: "bat", cat: "Forum", group: "Today", title: "Bat replied to your post", detail: "\"gg, rematch?\" · Bedwars tonight", time: "3 h", unread: false, to: "/post" },
  { id: "season", cat: "Servers", group: "Earlier", icon: "/blob/ceda10c5ff43e92720098d902ed85450.png", title: "Cubiq Season 3 starts Dec 1", detail: "Map and economy reset", time: "Yesterday", unread: false, to: "/server" },
  { id: "build", cat: "Achievements", group: "Earlier", icon: "/blob/14813b7fe530e52011c23f8691fa6ab6.png", title: "You placed #3 in Build Battle", detail: "Badge added to your profile", time: "Nov 24", unread: false, to: "/profile-overview" },
  { id: "ban", cat: "Servers", group: "Earlier", icon: "/blob/1ba15a6f97e3241782d7c38f68f23655.png", title: "Network ban on a player you reported", detail: "Thanks for reporting · Steve8", time: "Nov 22", unread: false, to: "/trust" },
];
