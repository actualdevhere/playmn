import { useStored } from "./store";

// Local stand-in for a signed-in Playmn account.
export type Session = { name: string; via: "password" | "discord" } | null;
export const useSession = () => useStored<Session>("session", { name: "Steve", via: "discord" });
