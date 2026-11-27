import { BrowserRouter, Route, Routes } from "react-router-dom";
import Bans from "./cubiq/Bans";
import Home from "./cubiq/Home";
import Layout, { B } from "./cubiq/Layout";
import Rules from "./cubiq/Rules";
import Landing from "./playmn/Landing";
import { Events, Forum, NetworkHome, Ranked, Servers, Soon, Tiers } from "./playmn/pages";
import { NetworkLayout, P } from "./playmn/ui";

function Placeholder() {
  return (
    <div className="content">
      <section className="panel"><div className="sub">This page hasn't been built yet.</div></section>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path={P} element={<NetworkLayout />}>
          <Route index element={<NetworkHome />} />
          <Route path="servers" element={<Servers />} />
          <Route path="ranked" element={<Ranked />} />
          <Route path="tiers" element={<Tiers />} />
          <Route path="seasons" element={<Soon name="Seasons" />} />
          <Route path="events" element={<Events />} />
          <Route path="forum" element={<Forum />} />
        </Route>
        <Route path={B} element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="rules" element={<Rules />} />
          <Route path="bans" element={<Bans />} />
          <Route path="*" element={<Placeholder />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
