import { Suspense } from "react";
import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import { routes } from "./routes";

// Every board from the design, by name, for browsing the whole design.
function AllPages() {
  return (
    <main style={{ maxWidth: 900, margin: "0 auto", padding: "48px 16px", fontFamily: "Inter, system-ui, sans-serif", color: "#EDEDEF" }}>
      <style>{"body{margin:0;background:#0A0A0B} a{color:#EDEDEF;text-decoration:none} a:hover{color:#4F5BEA}"}</style>
      <h1 style={{ fontSize: 28, margin: "0 0 24px" }}>All pages</h1>
      <ul style={{ listStyle: "none", padding: 0, margin: 0, columns: "2 280px", columnGap: 32 }}>
        {routes.map((r) => (
          <li key={r.path} style={{ padding: "6px 0", breakInside: "avoid" }}>
            <Link to={r.path}>{r.title}</Link> <span style={{ color: "#8E8E96", fontSize: 12, fontFamily: "'JetBrains Mono', monospace" }}>{r.path}</span>
          </li>
        ))}
      </ul>
    </main>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={null}>
        <Routes>
          {routes.map(({ path, Page }) => <Route key={path} path={path} element={<Page />} />)}
          <Route path="/pages" element={<AllPages />} />
          <Route path="*" element={<AllPages />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
