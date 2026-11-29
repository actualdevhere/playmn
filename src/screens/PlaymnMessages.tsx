// Direct messages: your real conversations (MessagesLive); logged out, log in first.
import { Navigate } from "react-router-dom";
import { loginPath, useSession } from "../lib/session";
import MessagesLive from "./MessagesLive";

export default function PlaymnMessages() {
  const { user, loaded } = useSession();
  if (!loaded) return <div aria-busy="true" style={{minHeight: "60vh"}} />;
  if (!user) return <Navigate to={loginPath(`/messages${window.location.search}`)} replace />;
  return <MessagesLive />;
}
