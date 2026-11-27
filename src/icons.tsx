type P = { size?: number };
const svg = (size: number, children: React.ReactNode) => (
  <svg aria-hidden="true" fill="currentColor" width={size} height={size} viewBox="0 0 24 24" style={{ flex: "none" }}>{children}</svg>
);

export const HomeIcon = ({ size = 17 }: P) => svg(size, <><rect height="10" rx="2.5" width="8" x="3" y="3" /><rect height="6" rx="2.5" width="8" x="13" y="3" /><rect height="6" rx="2.5" width="8" x="3" y="15" /><rect height="10" rx="2.5" width="8" x="13" y="11" /></>);
export const ForumIcon = ({ size = 17 }: P) => svg(size, <path d="M5 4h14a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-7l-5 4v-4H5a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3Z" />);
export const RulesIcon = ({ size = 17 }: P) => svg(size, <><path d="M4 5a2 2 0 0 1 2-2h5v17H6a2 2 0 0 0-2 2Z" /><path d="M20 5a2 2 0 0 0-2-2h-5v17h5a2 2 0 0 1 2 2Z" opacity=".55" /></>);
export const BansIcon = ({ size = 17 }: P) => svg(size, <path fillRule="evenodd" d="M12 2.5 19 5v6.5c0 4.6-3 8.3-7 10-4-1.7-7-5.4-7-10V5Zm3.2 6.8a1 1 0 0 0-1.4 0L11 12.1l-.8-.8a1 1 0 0 0-1.4 1.4l1.5 1.5a1 1 0 0 0 1.4 0l3.5-3.5a1 1 0 0 0 0-1.4Z" />);
export const VoteIcon = ({ size = 17 }: P) => svg(size, <path fillRule="evenodd" d="M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Zm10.7 5.3a1 1 0 0 0-1.4 0L11 12.6l-2.3-2.3a1 1 0 0 0-1.4 1.4l3 3a1 1 0 0 0 1.4 0l5-5a1 1 0 0 0 0-1.4Z" />);
export const StoreIcon = ({ size = 17 }: P) => svg(size, <><path d="M2.5 3.5h2.2a1.5 1.5 0 0 1 1.5 1.2L6.5 6h13.2a1.2 1.2 0 0 1 1.2 1.5l-1.6 6.4A2.5 2.5 0 0 1 16.9 16H9.3a2.5 2.5 0 0 1-2.4-1.9L5 5.5H2.5Z" /><circle cx="9.5" cy="19.5" r="1.8" /><circle cx="17" cy="19.5" r="1.8" /></>);
export const PlayIcon = ({ size = 17 }: P) => svg(size, <path d="M8 5.5v13l10-6.5Z" stroke="currentColor" strokeLinejoin="round" strokeWidth="3" />);
export const CopyIcon = ({ size = 14 }: P) => svg(size, <><path d="M9 3h9a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Z" /><path d="M4 8v10a3 3 0 0 0 3 3h10" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2.2" /></>);
export const SearchIcon = ({ size = 16 }: P) => svg(size, <><path fillRule="evenodd" d="M10.5 3a7.5 7.5 0 1 1 0 15 7.5 7.5 0 0 1 0-15Zm0 3a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9Z" /><rect height="8" rx="1.5" transform="rotate(-45 16.5 18)" width="3" x="15" y="14" /></>);
export const DiscordIcon = ({ size = 16 }: P) => svg(size, <path d="M19.27 5.33A16.3 16.3 0 0 0 15 4l-.6 1.12a16 16 0 0 0-4.8 0L9 4a16.3 16.3 0 0 0-4.3 1.35C2 9.4 1.25 13.37 1.62 17.3a16.5 16.5 0 0 0 5.27 2.67l1.07-1.76a10.6 10.6 0 0 1-1.68-.8l.4-.3a11.8 11.8 0 0 0 10.6 0l.4.3c-.53.31-1.08.57-1.65.79l1.07 1.76a16.4 16.4 0 0 0 5.28-2.67c.44-4.53-.73-8.46-3.11-11.96ZM8.52 14.91c-1.03 0-1.89-.95-1.89-2.12s.84-2.12 1.89-2.12 1.9.96 1.89 2.12c0 1.17-.84 2.12-1.89 2.12Zm6.97 0c-1.03 0-1.89-.95-1.89-2.12s.84-2.12 1.89-2.12 1.9.96 1.89 2.12c0 1.17-.83 2.12-1.89 2.12Z" />);
