import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowUpRight,
  Bookmark,
  Camera,
  Check,
  ChevronRight,
  Image,
  Mail,
  MessageCircle,
  Pin,
  Plus,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { Rail, Sidebar } from "../components/Sidebar";
import { Avatar, Button, Logo, Modal } from "../components/shared";
import { Conversation } from "../components/Conversation";
import { useAuthStore } from "../store/useAuthStore";
import { useChatStore, errorText } from "../store/useChatStore";
import { useThemeStore } from "../store/useThemeStore";
import { asPhoto, preview } from "../lib/format";
import { THEMES } from "../constants";
import { axiosInstance as api } from "../lib/axios";

function Settings() {
  const { theme, setTheme } = useThemeStore();
  return (
    <div className="themeList">
      {["pinkclient", ...THEMES].map((t) => (
        <button className={theme === t ? "chosen" : ""} key={t} onClick={() => setTheme(t)}>
          <span data-theme={t}>
            <i />
            <i />
            <i />
          </span>
          {t === "pinkclient" ? "PinkClient" : t}
          {t === theme && <Check size={16} />}
        </button>
      ))}
    </div>
  );
}

function ContactInfo({ peer, photos, close, pin, pinned, starred, open, showPhoto, toSaved }) {
  return (
    <aside className="details scroll">
      <header className="between">
        <h3>Contact info</h3>
        <Button label="Close info" onClick={close}>
          <X />
        </Button>
      </header>
      <div className="bio">
        <Avatar user={peer} show size={92} />
        <h2>{peer.fullName}</h2>
        <p>{peer.email}</p>
        <div className="quick">
          <button onClick={pin} aria-pressed={pinned}>
            <Pin />
            {pinned ? "Unpin" : "Pin chat"}
          </button>
          <button onClick={toSaved}>
            <Bookmark />
            Saved{starred > 0 ? " (" + starred + ")" : ""}
          </button>
        </div>
      </div>
      <div className="collection">
        <div className="between">
          <h3>
            Shared media <small>{photos.length}</small>
          </h3>
          {photos.length > 0 && (
            <button className="linkBtn" onClick={() => open("media")}>
              View all
            </button>
          )}
        </div>
        {photos.length ? (
          <div className="gallery">
            {photos.slice(0, 6).map((m) => (
              <button key={m._id} onClick={() => showPhoto(m.image)}>
                <img src={m.image} alt="Shared photo" />
              </button>
            ))}
          </div>
        ) : (
          <p>Photos you share will appear here.</p>
        )}
      </div>
      <button className="removeContact" onClick={() => open("remove")}>
        <Trash2 size={17} />
        Remove contact
      </button>
    </aside>
  );
}

const titles = {
  new: "New chat",
  profile: "My profile",
  settings: "Appearance",
  logout: "Sign out?",
  remove: "Remove contact?",
  delete: "Delete message?",
  media: "Shared media",
  photo: "Photo",
};
const pref = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};
export function HomePage({ me }) {
  const { users, threads, active, me: id, open, begin, close, add, remove, change } = useChatStore();
  const { update, logout } = useAuthStore();
  const demo = me._id === "demo";
  const [mode, setMode] = useState("Chats");
  const [info, showInfo] = useState(() => window.innerWidth >= 1280);
  const [popup, setPopup] = useState(null);
  const [busy, saving] = useState(false);
  const [photo, selectPhoto] = useState("");
  const [pendingJump, jump] = useState(null);
  const prefix = "pink:" + me._id + ":";
  const [pins, pin] = useState(() => (demo ? [] : pref(prefix + "pins", [])));
  const [bookmarks, mark] = useState(() => (demo ? [] : pref(prefix + "saved", [])));
  const [savedData, setSaved] = useState({});
  const path = useLocation().pathname,
    navigate = useNavigate();
  useEffect(() => {
    const wide = window.matchMedia("(min-width:1280px)");
    const resize = () => showInfo(wide.matches);
    wide.addEventListener("change", resize);
    return () => wide.removeEventListener("change", resize);
  }, []);
  useEffect(() => {
    begin(me._id);
    return close;
  }, [me._id, begin, close]);
  useEffect(() => {
    if (path === "/profile" || path === "/settings") setPopup({ type: path.slice(1) });
  }, [path]);
  useEffect(() => {
    if (demo || !bookmarks.length || mode !== "Saved") return;
    const abort = new AbortController();
    api
      .post("/messages/saved", { ids: bookmarks }, { signal: abort.signal })
      .then(({ data }) => setSaved(Object.fromEntries(data.map((m) => [m._id, m]))))
      .catch((err) => {
        if (!abort.signal.aborted) toast.error(errorText(err));
      });
    return () => abort.abort();
  }, [demo, mode, bookmarks]);
  const peer = users.find((u) => u._id === active);
  const current = threads[active] || [];
  const photos = current.filter((m) => m.image).reverse();
  const savedMap = {
    ...savedData,
    ...Object.fromEntries(
      Object.values(threads)
        .flat()
        .map((m) => [m._id, m]),
    ),
  };
  const saved = bookmarks.flatMap((key) => {
    const msg = savedMap[key];
    if (!msg || msg.deletedAt) return [];
    const contact = users.find((c) => c._id === (msg.senderId === id ? msg.receiverId : msg.senderId));
    return contact ? [{ id: key, peer: contact._id, name: contact.fullName, text: preview(msg) }] : [];
  });
  const dismiss = () => {
    setPopup(null);
    selectPhoto("");
    if (path !== "/") navigate("/", { replace: true });
  };
  const dialog = (type, item) => setPopup({ type, item });
  const showPhoto = (url) => dialog("photo", url);
  const toggleInfo = () => showInfo(!info);
  const select = (key) => {
    if (window.innerWidth < 1280) showInfo(false);
    open(key);
    dismiss();
  };
  const switchMode = (name) => {
    setMode(name);
    if (window.innerWidth < 790) open(null);
    if (window.innerWidth < 1280) showInfo(false);
  };
  const toggle = (key, values, set, value) => {
    const next = values.includes(value)
      ? values.filter((x) => x !== value)
      : [value, ...values].slice(0, 500);
    set(next);
    if (!demo) localStorage.setItem(prefix + key, JSON.stringify(next));
  };
  const pinChat = () => toggle("pins", pins, pin, active);
  const star = (msg) => toggle("saved", bookmarks, mark, msg._id);
  const pinned = pins.includes(active);
  async function submit(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    saving(true);
    try {
      if (popup.type === "new") {
        await add(form.get("email"));
        setMode("Chats");
        if (window.innerWidth < 1280) showInfo(false);
      }
      if (popup.type === "profile") {
        await update({ fullName: form.get("name"), profilePic: photo });
        toast.success("Profile updated");
      }
      if (popup.type === "remove") {
        await remove(active);
        showInfo(false);
        toast.success("Contact removed");
      }
      if (popup.type === "logout") {
        await logout();
        navigate("/login", { replace: true });
        return;
      }
      if (popup.type === "delete") await change(popup.item, "delete");
      dismiss();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      saving(false);
    }
  }
  const type = popup?.type;
  const accountLink = (
    <Link className="primary" to="/signup">
      Create account <ArrowUpRight size={18} />
    </Link>
  );
  if (id !== me._id)
    return (
      <main className="splash">
        <Logo />
      </main>
    );
  return (
    <main className={"workspace " + (peer ? "selected " : "") + (info && peer ? "withInfo" : "")}>
      <Rail {...{ me, mode, dialog }} setMode={switchMode} />
      <Sidebar
        key={mode}
        {...{ mode, pins, saved, dialog, select }}
        goTo={(m) => {
          jump(m.id);
          select(m.peer);
        }}
      />
      {peer ? (
        <>
          <Conversation
            key={active}
            {...{ me, peer, dialog, info, toggleInfo, showPhoto, pinned, star, pendingJump }}
            covered={Boolean(popup)}
            clearJump={() => jump(null)}
            marks={bookmarks}
            pin={pinChat}
            media={() => dialog("media")}
          />
          {info && (
            <>
              <button aria-label="Dismiss contact info" className="detailShade" onClick={toggleInfo} />
              <ContactInfo
                {...{ peer, photos, showPhoto, pinned }}
                pin={pinChat}
                starred={saved.length}
                close={toggleInfo}
                open={dialog}
                toSaved={() => {
                  showInfo(false);
                  switchMode("Saved");
                }}
              />
            </>
          )}
        </>
      ) : (
        <section className="welcome">
          <div className="emptyArt">
            <MessageCircle size={74} strokeWidth={1.35} />
            <span>💬</span>
          </div>
          <h2>{users.length ? "Pick a conversation" : "Who’s on PinkClient?"}</h2>
          <p>
            {users.length
              ? "Open a chat or start a new one."
              : "Add a friend by email to send your first message."}
          </p>
          <button className="primary" onClick={() => dialog("new")}>
            <Plus size={18} />
            New chat
          </button>
        </section>
      )}
      {type && (
        <Modal title={titles[type]} close={dismiss} wide={["settings", "photo", "media"].includes(type)}>
          {type === "new" && (
            <>
              {demo ? (
                <div className="demoNote">
                  <p>These sample chats reset on refresh. Create an account to message real people.</p>
                  {accountLink}
                </div>
              ) : (
                <form onSubmit={submit}>
                  <label>
                    Add a contact by email
                    <input
                      type="email"
                      placeholder="friend@example.com"
                      name="email"
                      required
                      autoFocus
                    />
                  </label>
                  <button className="primary" disabled={busy}>
                    <UserPlus size={18} />
                    Add contact
                  </button>
                </form>
              )}
              {!!users.length && (
                <div className="newList">
                  <h3>Contacts</h3>
                  {users.map((c) => (
                    <button key={c._id} onClick={() => select(c._id)}>
                      <Avatar user={c} show size={36} />
                      {c.fullName}
                      <ChevronRight size={16} />
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
          {type === "settings" && <Settings />}
          {type === "profile" &&
            (demo ? (
              <div className="demoNote">
                <Avatar user={me} size={70} />
                <h3>{me.fullName}</h3>
                <p>
                  You’re exploring a demo with simulated replies. Sign in to personalize your own
                  profile.
                </p>
                {accountLink}
                <Link className="linkBtn" to="/login">
                  Sign in
                </Link>
              </div>
            ) : (
              <form onSubmit={submit}>
                <label className="pickAvatar">
                  <Avatar size={86} user={{ ...me, profilePic: photo || me.profilePic }} />
                  <span>
                    <Camera size={18} />
                  </span>
                  <input
                    hidden
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={async (e) => {
                      if (e.target.files[0])
                        try {
                          selectPhoto(await asPhoto(e.target.files[0]));
                        } catch (e) {
                          toast.error(errorText(e));
                        }
                    }}
                  />
                </label>
                <label>
                  Display name
                  <input name="name" required maxLength={60} defaultValue={me.fullName} />
                </label>
                <p className="accountEmail">
                  <Mail size={16} />
                  {me.email}
                </p>
                <button className="primary" disabled={busy}>
                  Save profile
                </button>
              </form>
            ))}
          {type === "media" &&
            (photos.length ? (
              <div className="gallery">
                {photos.map((m) => (
                  <button key={m._id} onClick={() => showPhoto(m.image)}>
                    <img src={m.image} alt="Shared photo" />
                  </button>
                ))}
              </div>
            ) : (
              <p className="emptyList">
                <Image />
                No photos shared yet.
              </p>
            ))}
          {type === "photo" && <img className="photoView" src={popup.item} alt="Full photo" />}
          {["remove", "delete", "logout"].includes(type) && (
            <form onSubmit={submit}>
              <p>
                {type === "logout"
                  ? "You can sign back in to access your chats."
                  : type === "remove"
                    ? "This hides the chat from your list. Adding them again or receiving a message brings it back."
                    : "This removes the message from both sides of the conversation."}
              </p>
              <div className="between confirm">
                <button className="linkBtn" type="button" onClick={dismiss}>
                  Cancel
                </button>
                <button className="primary" disabled={busy}>
                  {titles[type].slice(0, -1)}
                </button>
              </div>
            </form>
          )}
        </Modal>
      )}
    </main>
  );
}
