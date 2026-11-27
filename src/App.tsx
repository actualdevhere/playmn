import { BrowserRouter, Route, Routes } from "react-router-dom";
import Layout, { navItems } from "./Layout";
import Home from "./pages/Home";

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
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          {navItems.slice(1).map((n) => <Route key={n.to} path={n.to} element={<Placeholder />} />)}
          <Route path="/profile" element={<Placeholder />} />
          <Route path="*" element={<Placeholder />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
