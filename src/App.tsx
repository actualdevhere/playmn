import type React from "react";
import { Fragment, Suspense } from "react";
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { lazy } from "react";
import { AccountStanding, GameProfiles, NotificationSettings } from "./screens/AccountSettings";
import NetworkLayout from "./layouts/NetworkLayout";
import OwnerLayout from "./layouts/OwnerLayout";
import CubiqAdminLayout from "./layouts/generated/CubiqAdminLayout";
import CubiqSiteLayout from "./layouts/generated/CubiqSiteLayout";
import SuperAdminLayout from "./layouts/SuperAdminLayout";

// Sidebar areas generated from the design (scripts/convert-design.py).
const SIDEBAR_LAYOUTS = { CubiqSite: CubiqSiteLayout, CubiqAdmin: CubiqAdminLayout, SuperAdmin: SuperAdminLayout } as const;
import { routes } from "./routes";
import { loginPath, useSession } from "./lib/session";

/** Super-admin pages: Playmn admins only (users.is_admin; the API checks it too). */
function AdminGate({ children }: { children: React.ReactNode }) {
  const { user, loaded } = useSession();
  const { pathname } = useLocation();
  if (!loaded) return null;
  if (!user) return <Navigate to={loginPath(pathname)} replace />;
  if (!user.isAdmin) {
    return (
      <div style={{minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "14px", textAlign: "center", padding: "16px"}}>
        <div style={{fontSize: "26px", fontWeight: "800"}}>Admins only</div>
        <div style={{color: "#8E8E96", fontSize: "14px"}}>This part of Playmn is for the Playmn team.</div>
        <Link to="/" style={{height: "44px", padding: "0 18px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "14px", fontWeight: "500", display: "inline-flex", alignItems: "center"}}>All servers</Link>
      </div>
    );
  }
  return <>{children}</>;
}

function MyProfile({ tab }: { tab?: string }) {
  const { user, loaded } = useSession();
  if (!loaded) return null;
  return <Navigate to={user ? `/u/${user.name}${tab ? `?tab=${tab}` : ""}` : loginPath("/identity")} replace />;
}

const Feed = lazy(() => import("./screens/PlaymnFeed"));
const PostPage = lazy(() => import("./screens/PlaymnPost"));
const Login = lazy(() => import("./screens/Login"));
const ServerPage = lazy(() => import("./screens/ServerPage"));
const ProfilePage = lazy(() => import("./screens/ProfilePage"));
const SupportPage = lazy(() => import("./screens/SupportPage"));
const StorePage = lazy(() => import("./screens/StorePage"));
const OrdersPage = lazy(() => import("./screens/OrdersPage"));
const OwnerStore = lazy(() => import("./screens/OwnerStore"));
import { SERVER_PAGES, ToServerAdmin } from "./site/server-pages";
const OwnerBranding = lazy(() => import("./screens/OwnerBranding"));
const ServerSite = lazy(() => import("./site/ServerSite"));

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

// Old address for the server list, which is now the home page.
function ServersRedirect() {
  const { search } = useLocation();
  return <Navigate to={`/${search}`} replace />;
}

const accountRoutes = ["/edit-profile", "/security", "/connected", "/skin", "/notifs", "/link-game", "/trust"];

function AccountSettingsGate({ children }: { children: React.ReactNode }) {
  const { user, loaded } = useSession();
  const { pathname, search } = useLocation();
  if (!loaded) return null;
  return user ? <Fragment key={user.id}>{children}</Fragment> : <Navigate to={loginPath(pathname + search)} replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={null}>
        <Routes>
          <Route path="/servers" element={<ServersRedirect />} />
          <Route path="/logins" element={<Login />} />
          <Route path="/login" element={<Login />} />
          <Route element={<NetworkLayout />}>
            {/* New post opens as a dialog over the feed. */}
            <Route path="/composer" element={<Feed />} />
            <Route path="/p/:id" element={<PostPage />} />
            <Route path="/post" element={<Navigate to="/feed" replace />} />
            <Route path="/boards" element={<Navigate to="/tiers" replace />} />
            <Route path="/profile-overview" element={<MyProfile tab="minecraft" />} />
            <Route path="/server/:slug" element={<ServerPage />} />
            <Route path="/u/:name" element={<ProfilePage />} />
            <Route path="/support" element={<SupportPage />} />
            <Route path="/server/:slug/store" element={<StorePage />} />
            <Route path="/orders" element={<OrdersPage />} />
            <Route path="/identity" element={<MyProfile />} />
            <Route path="/notifs" element={<AccountSettingsGate><NotificationSettings /></AccountSettingsGate>} />
            <Route path="/link-game" element={<AccountSettingsGate><GameProfiles /></AccountSettingsGate>} />
            <Route path="/trust" element={<AccountSettingsGate><AccountStanding /></AccountSettingsGate>} />
            {routes.filter((r) => r.layout === "network" && !["/post", "/boards", "/profile-overview"].includes(r.path)).map(({ path, Page }) => <Route key={path} path={path} element={accountRoutes.includes(path) ? <AccountSettingsGate><Page /></AccountSettingsGate> : <Page />} />)}
          </Route>
          <Route element={<OwnerLayout />}>
            <Route path="/owner/store" element={<ToServerAdmin page="store"><OwnerStore /></ToServerAdmin>} />
            <Route path="/owner/branding" element={<OwnerBranding />} />
            {routes.filter((r) => r.layout === "owner").map(({ path, Page }) => {
              const page = path.replace(/^\/owner\/?/, "");
              return <Route key={path} path={path} element={SERVER_PAGES.includes(page) ? <ToServerAdmin page={page}><Page /></ToServerAdmin> : <Page />} />;
            })}
          </Route>
          {Object.entries(SIDEBAR_LAYOUTS).map(([name, Layout]) => (
            <Route key={name} element={name === "SuperAdmin" ? <AdminGate><Layout /></AdminGate> : <Layout />}>
              {routes.filter((r) => r.layout === name).map(({ path, Page }) => <Route key={path} path={path} element={<Page />} />)}
            </Route>
          ))}
          {routes.filter((r) => !r.layout && !accountRoutes.includes(r.path)).map(({ path, Page }) => <Route key={path} path={path} element={<div className="page-enter"><Page /></div>} />)}
          <Route path="/s/:slug/*" element={<ServerSite />} />
          <Route path="/pages" element={<AllPages />} />
          <Route path="*" element={<AllPages />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
