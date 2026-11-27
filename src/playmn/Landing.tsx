import { Link } from "react-router-dom";
import { DiscordIcon, ForumIcon, StoreIcon, VoteIcon } from "../icons";

const Check = ({ color }: { color: string }) => (
  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" style={{ color, flex: "none" }}>
    <path d="M5 12.5 10 17.5 19 7" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.6" />
  </svg>
);

const platforms = ["Java 1.21+", "Paper, Spigot, Folia", "Velocity, BungeeCord", "Fabric, NeoForge"];
const features = ["One login everywhere", "Events & tiers", "Network forum", "Store with QPay", "Templates & editor", "Discord login"];
const plans = [
  { name: "Free", price: "₮0", cta: "Choose Free", items: ["Site on name.playmn.app", "All templates", "Shared Playmn login", "Network forum & events", "Discord login"] },
  { name: "Pro", price: "₮[PRO]", cta: "Choose Pro", popular: true, items: ["Custom domain", "Custom website & code", "Full editor & themes", "Store with 0% fee", "Priority support"] },
];

export default function Landing() {
  return (
    <div className="pm">
      <div className="pm-wrap">
        <header className="pm-header">
          <img src="/img/playmn-wordmark.png" alt="Playmn" style={{ height: 28 }} />
          <nav className="pm-nav">
            {["Features", "Pricing", "Games", "Docs"].map((n) => <a key={n} href={"#" + n.toLowerCase()}>{n}</a>)}
          </nav>
          <Link to="/network" className="pm-login">Network</Link>
          <a href="#" className="pm-login">Log in</a>
          <a href="#" className="pm-btn pm-primary"><DiscordIcon />Start free</a>
        </header>

        <section className="pm-hero">
          <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            <h1>One network.<br />Every server.</h1>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <a href="#" className="pm-btn pm-primary"><DiscordIcon />Start with Discord</a>
              <Link to="/s/cubiq" className="pm-btn">See a live server</Link>
            </div>
          </div>
          <div className="pm-shot">
            <img className="cover" src="/img/hero.jpg" alt="" aria-hidden="true" style={{ objectPosition: "center 60%", opacity: 0.55 }} />
            <div className="pm-shot-fade" />
            <div className="pm-shot-body">
              <span style={{ fontSize: 30, fontWeight: 800 }}>your-server.playmn.app</span>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <span className="pm-chip"><StoreIcon size={13} />Store</span>
                <span className="pm-chip"><ForumIcon size={13} />Forum</span>
                <span className="pm-chip"><VoteIcon size={13} />Votes</span>
                <span className="pm-chip"><DiscordIcon size={13} />Discord</span>
              </div>
            </div>
          </div>
        </section>

        <section className="pm-platforms">
          {platforms.map((p) => <span key={p} className="pm-pill">{p}</span>)}
        </section>

        <section className="pm-section" id="features">
          <h2>Everything a server needs</h2>
          <div className="pm-features">
            {features.map((f) => (
              <div key={f} className="pm-feature"><span className="pm-feature-icon" aria-hidden="true" /><div>{f}</div></div>
            ))}
          </div>
        </section>

        <section className="pm-section" id="pricing">
          <h2>Simple pricing</h2>
          <div className="pm-plans">
            {plans.map((p) => (
              <div key={p.name} className="pm-plan">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: 16, fontWeight: 600 }}>{p.name}</span>
                  {p.popular && <span className="pm-popular">Popular</span>}
                </div>
                <div><span className="pm-price">{p.price}</span><span className="dim" style={{ fontSize: 14 }}> / month</span></div>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {p.items.map((i) => <div key={i} style={{ display: "flex", gap: 8, fontSize: 14 }}><Check color={p.popular ? "var(--accent)" : "var(--muted)"} />{i}</div>)}
                </div>
                <a href="#" className={"pm-btn" + (p.popular ? " pm-primary" : "")} style={{ justifyContent: "center" }}>{p.cta}</a>
              </div>
            ))}
          </div>
        </section>

        <footer className="pm-footer"><img src="/img/playmn-wordmark.png" alt="Playmn" style={{ height: 22 }} /></footer>
      </div>
    </div>
  );
}
