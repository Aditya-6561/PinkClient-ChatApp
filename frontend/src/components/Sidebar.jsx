import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Bookmark,
  Check,
  ChevronRight,
  LogOut,
  MessageCircle,
  Moon,
  Pin,
  Search,
  Settings2,
  SquarePen,
  Sun,
  Users,
  X,
} from "lucide-react";
import { useChatStore } from "../store/useChatStore";
import { useThemeStore } from "../store/useThemeStore";
import { day, preview, time } from "../lib/format";
import { Button, Avatar, Logo, Status } from "./shared";
export function Rail({ me, mode, setMode, dialog }) {
  const { theme, setTheme } = useThemeStore();
  const dark = [
    "dark",
    "night",
    "dracula",
    "coffee",
    "black",
    "business",
    "dim",
    "forest",
    "synthwave",
    "luxury",
    "sunset",
    "halloween",
  ].includes(theme);
  const demo = me._id === "demo";
  return (
    <nav className="rail" aria-label="Main navigation">
      <button className="railLogo" onClick={() => setMode("Chats")} aria-label="PinkClient home">
        <Logo />
      </button>
      {[
        [MessageCircle, "Chats"],
        [Users, "Contacts"],
        [Bookmark, "Saved"],
      ].map(([Icon, name]) => (
        <Button
          key={name}
          label={name}
          className={mode === name ? "current" : ""}
          onClick={() => setMode(name)}
        >
          <Icon />
        </Button>
      ))}
      <div className="railSpace" />
      <Button
        label={dark ? "Light mode" : "Dark mode"}
        onClick={() => setTheme(dark ? "pinkclient" : "night")}
      >
        {dark ? <Sun /> : <Moon />}
      </Button>
      <Button label="Settings" onClick={() => dialog("settings")}>
        <Settings2 />
      </Button>
      {!demo && (
        <Button label="Sign out" onClick={() => dialog("logout")}>
          <LogOut />
        </Button>
      )}
      <button
        className="profileBtn"
        title="Profile"
        aria-label="Profile"
        onClick={() => dialog("profile")}
      >
        <Avatar user={me} size={38} />
      </button>
    </nav>
  );
}

export function Sidebar({ mode, pins, saved, dialog, select, goTo }) {
  const { users, active, typing, me, loading, refresh, problem, connected } = useChatStore();
  const [term, search] = useState("");
  const [filter, filterBy] = useState("All");
  const q = term.trim().toLowerCase();
  const matches = (u) => [u.fullName, u.email].some((v) => v.toLowerCase().includes(q));
  const rows = users
    .filter(
      (u) =>
        matches(u) &&
        (mode !== "Chats" || filter === "All" || (filter === "Unread" ? u.unread : u.online)),
    )
    .sort((a, b) =>
      mode === "Contacts"
        ? a.fullName.localeCompare(b.fullName)
        : Number(pins.includes(b._id)) - Number(pins.includes(a._id)) ||
          (b.latest?.createdAt || "").localeCompare(a.latest?.createdAt || ""),
    );
  const savedRows = saved.filter(
    (m) => m.text.toLowerCase().includes(q) || m.name.toLowerCase().includes(q),
  );
  const chats = mode === "Chats";
  const count = users.filter((u) => u.unread).length;
  return (
    <aside className="inbox">
      <header className="between">
        <h1>{chats ? "PinkClient" : mode}</h1>
        <Button label="New chat" className="composeNew" onClick={() => dialog("new")}>
          <SquarePen />
        </Button>
      </header>
      <div className="filterBar">
        <label className="search">
          <Search />
          <input
            type="search"
            placeholder={
              mode === "Saved" ? "Search saved messages" : chats ? "Search chats" : "Search contacts"
            }
            value={term}
            onChange={(e) => search(e.target.value)}
          />
          {term && (
            <Button label="Clear search" onClick={() => search("")}>
              <X />
            </Button>
          )}
        </label>
        {chats && (
          <div className="filters">
            {["All", "Unread", "Online"].map((name) => (
              <button key={name} aria-pressed={filter === name} onClick={() => filterBy(name)}>
                {name === "All" ? "All chats" : name}
                {name === "Unread" && count > 0 && <span>{count}</span>}
              </button>
            ))}
          </div>
        )}
      </div>
      {problem && (
        <button className="error" onClick={refresh}>
          {problem} · Retry
        </button>
      )}
      {!connected && me && me !== "demo" && (
        <small className="offline">Reconnecting to live chat…</small>
      )}
      <div className="people scroll">
        {mode === "Saved" ? (
          savedRows.length ? (
            savedRows.map((m) => (
              <button className="contact savedRow" key={m.id} onClick={() => goTo(m)}>
                <Bookmark size={19} />
                <span className="clip">
                  <b>{m.name}</b>
                  <span className="snippet">{m.text}</span>
                </span>
                <ChevronRight size={16} />
              </button>
            ))
          ) : (
            <div className="emptyList">{q ? "No matches" : "Bookmark a message to find it here."}</div>
          )
        ) : loading ? (
          <div className="emptyList">Loading conversations…</div>
        ) : rows.length === 0 ? (
          <div className="emptyList">
            {q
              ? "No matches"
              : filter === "Unread"
                ? "All caught up"
                : filter === "Online"
                  ? "Nobody online right now"
                  : "No contacts yet"}
            {!users.length && (
              <button className="linkBtn" onClick={() => dialog("new")}>
                Add a contact
              </button>
            )}
          </div>
        ) : (
          rows.map((u) => {
            const msg = u.latest;
            const stamp = msg && day(msg.createdAt);
            return (
              <button
                key={u._id}
                className={"contact " + (u._id === active ? "active" : "") + (u.unread ? " unread" : "")}
                onClick={() => select(u._id)}
              >
                <Avatar user={u} show size={48} />
                <span className="clip">
                  <span className="between rowName">
                    <b>{u.fullName}</b>
                    {chats && msg && (
                      <time>
                        {stamp === "Today"
                          ? time(msg.createdAt)
                          : stamp === "Yesterday"
                            ? stamp
                            : stamp.split(",")[0]}
                      </time>
                    )}
                  </span>
                  <span className="between rowSnippet">
                    {chats && msg?.senderId === me && !msg.deletedAt && <Status msg={msg} />}
                    <span className={"snippet " + (typing[u._id] ? "onlineText" : "")}>
                      {!chats ? u.email : typing[u._id] ? "Typing…" : preview(msg)}
                    </span>
                    {chats &&
                      (u.unread > 0 ? (
                        <span className="count">{u.unread}</span>
                      ) : pins.includes(u._id) ? (
                        <Pin className="pinIcon" size={14} fill="currentColor" />
                      ) : null)}
                  </span>
                </span>
                {!chats && (active === u._id ? <Check size={16} /> : <ChevronRight size={16} />)}
              </button>
            );
          })
        )}
      </div>
      {me === "demo" && (
        <div className="demoFoot between">
          <span>Demo mode</span>
          <Link to="/login">
            Sign in <ArrowRight size={15} />
          </Link>
        </div>
      )}
    </aside>
  );
}
