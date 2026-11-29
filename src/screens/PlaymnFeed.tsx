// Network forum feed (/feed; /composer opens the new-post dialog over it).
import { useLocation, useNavigate } from "react-router-dom";
import { Forum } from "../components/forum";

export default function PlaymnFeed() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  return <Forum composeOpen={pathname === "/composer"} onCloseCompose={() => { if (pathname === "/composer") navigate("/feed"); }} />;
}
