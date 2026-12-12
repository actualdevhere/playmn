import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { CATS, type Cat } from "../data/notifications";
import { useNotifications } from "../lib/notifications";
import { loginPath, useSession } from "../lib/session";
import "./PlaymnNotifList.css";

export default function PlaymnNotifList() {
  const [cat, setCat] = useState<Cat>("All");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const { items, status, reload, markRead, markAll } = useNotifications();
  const { user, loaded } = useSession();
  if (loaded && !user) return <Navigate to={loginPath("/notif-list")} replace />;

  const shown = items.filter(note => (cat === "All" || note.cat === cat) && (!unreadOnly || note.unread));

  async function clearUnread() {
    setSaving(true);
    setSaveError(false);
    try {
      await markAll();
    } catch {
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="notifications-inbox">
      <header>
        <h1>Notifications</h1>
        <button type="button" onClick={clearUnread} disabled={saving || !items.some(note => note.unread)}>
          {saving ? "Marking as read…" : "Mark all read"}
        </button>
      </header>
      <div className="notifications-filters">
        <div role="group" aria-label="Notification category">
          {CATS.map(category => <button key={category} type="button" aria-pressed={cat === category}
            onClick={() => setCat(category)}>{category}</button>)}
        </div>
        <label><input type="checkbox" checked={unreadOnly} onChange={event => setUnreadOnly(event.target.checked)} /> Unread only</label>
      </div>
      {saveError && <p role="status">Couldn’t mark notifications as read. Try again.</p>}
      {status === "loading" && <p role="status">Loading notifications…</p>}
      {status === "error" && <div className="notifications-retry" role="status">
        Couldn’t load notifications. <button type="button" onClick={reload}>Try again</button>
      </div>}
      {status === "ready" && shown.length === 0 && <p role="status">
        {cat !== "All" || unreadOnly ? "No notifications match these filters." : "No notifications yet."}
      </p>}
      {(["Today", "Earlier"] as const).map(group => {
        const groupItems = shown.filter(note => note.group === group);
        return groupItems.length > 0 && <section key={group} aria-label={group}>
          <h2>{group}</h2>
          <ul>{groupItems.map(note => (
            <li key={note.id}>
              <Link className="notification-entry" to={note.to} data-unread={note.unread} onClick={() => {
                if (note.unread) markRead(note.id);
              }}>
                {note.icon && <img src={note.icon} alt="" width="28" height="28" />}
                <span className="notification-text"><strong>{note.title}</strong><span>{note.detail}</span></span>
                <span className="notification-meta">{note.unread && <span>Unread</span>}{note.time}</span>
              </Link>
            </li>
          ))}</ul>
        </section>;
      })}
    </main>
  );
}
