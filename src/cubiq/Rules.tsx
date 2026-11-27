import PageBanner from "./PageBanner";

const rules = [
  ["Be respectful", "No harassment or hate speech."],
  ["No cheating", "No hacked clients, x-ray or exploits."],
  ["Anything goes past spawn", "Cheating and raiding allowed past 500 blocks."],
  ["Keep chat clean", "No spam or advertising."],
  ["Spawn is safe", "No PvP or griefing within 500 blocks."],
  ["Listen to staff", "Appeals go to Discord."],
];

const punishments = [
  ["First time", "Warning"],
  ["Second time", "24 h mute or ban"],
  ["Third time", "7 day ban"],
  ["Cheating or hate speech", "Permanent ban"],
];

export default function Rules() {
  return (
    <div className="content">
      <PageBanner title="Rules" sub="Be kind. Play fair." img="/img/survival.jpg" pos="left 70%" />
      <div className="split">
        <div>
          {rules.map(([t, d], i) => (
            <div className="row-item" key={t}>
              <span className="mono num">{String(i + 1).padStart(2, "0")}</span>
              <div><div className="title">{t}</div><div className="sub">{d}</div></div>
            </div>
          ))}
        </div>
        <section className="panel">
          <div className="section-head"><h3>Punishments</h3></div>
          {punishments.map(([k, v]) => (
            <div className="kv" key={k}><span>{k}</span><span>{v}</span></div>
          ))}
          <div><a href="#" className="btn">Appeal on Discord</a></div>
        </section>
      </div>
    </div>
  );
}
