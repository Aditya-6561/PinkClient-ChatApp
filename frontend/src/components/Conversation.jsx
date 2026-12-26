import { Link } from "react-router-dom";
import { memo, useState, useEffect, useRef, useLayoutEffect, Fragment } from "react";
import {
  ArrowLeft,
  ArrowDown,
  ArrowUp,
  Search,
  X,
  Send,
  Smile,
  ImagePlus,
  Ellipsis,
  EllipsisVertical,
  PanelRight,
  CornerUpLeft,
  Pencil,
  Copy,
  Trash2,
  Bookmark,
  Ban,
  Check,
  LoaderCircle,
  Pin,
  UserRound,
  Images,
  Heart,
  Camera,
  Sparkles,
  Music2,
  Cloud,
  Star,
  Coffee,
  Moon,
  Flower2,
  Sun,
  Headphones,
  Plane,
  Zap,
  Paperclip,
} from "lucide-react";
import toast from "react-hot-toast";
import { Button, Avatar, Status } from "./shared";
import { day, time, preview, asPhoto } from "../lib/format";
import { useChatStore, errorText } from "../store/useChatStore";

const icons = [
  Heart,
  Star,
  Music2,
  Cloud,
  Smile,
  Camera,
  Headphones,
  Sparkles,
  Sun,
  Plane,
  Moon,
  Flower2,
  Coffee,
  Zap,
  Paperclip,
  Send,
];
const Wallpaper = memo(function Wallpaper() {
  return (
    <div className="pattern" aria-hidden="true">
      {Array.from({ length: 252 }, (_, i) => {
        const Icon = icons[(i * 7 + Math.floor(i / 9) * 5) % icons.length];
        return (
          <Icon
            key={i}
            strokeWidth={1.35}
            size={16 + ((i * 7) % 14)}
            style={{
              transform:
                "translate(" +
                (i % 3) * 9 +
                "px," +
                ((i * 17) % 23) +
                "px) rotate(" +
                (((i * 39) % 74) - 37) +
                "deg)",
            }}
          />
        );
      })}
    </div>
  );
});
const emojis = ["❤️", "😂", "🔥", "👍", "😍", "🎉"];
const composerEmojis = [
  ...emojis,
  "😊",
  "🙌",
  "👋",
  "✨",
  "🥹",
  "💯",
  "👀",
  "🤔",
  "😘",
  "😄",
  "🫶",
  "😭",
  "🤝",
  "🙏",
  "💕",
  "✅",
  "🤩",
  "🏔️",
];
function Message({ msg, me, contact, prior, openMenu, openPhoto, jump, saved, match, doReact, last }) {
  const mine = msg.senderId === me._id;
  const reactions = [...new Set(Object.values(msg.reactions || {}))];
  return (
    <div
      id={"m" + msg._id}
      className={
        "line " +
        (mine ? "mine " : "") +
        (reactions.length ? "reacted " : "") +
        (match ? "matched " : "")
      }
    >
      {!mine && <div className="lineFace">{last && <Avatar user={contact} size={31} />}</div>}
      <div
        className={"bubble " + (msg.image ? "withPhoto " : "") + (msg.deletedAt ? "removed" : "")}
        onContextMenu={(e) => {
          e.preventDefault();
          if (!msg.deletedAt) openMenu(e, msg);
        }}
      >
        {prior && (
          <button className="quote" onClick={() => jump(prior._id)}>
            <b>{prior.senderId === me._id ? "You" : contact.fullName}</b>
            <span>{preview(prior)}</span>
          </button>
        )}
        {msg.image && (
          <button className="attached" aria-label="View photo" onClick={() => openPhoto(msg.image)}>
            <img alt="Chat attachment" src={msg.image} />
          </button>
        )}
        <div className="messageBody">
          {msg.deletedAt ? (
            <i>
              <Ban size={14} /> Message deleted
            </i>
          ) : (
            <span className="content">{msg.text}</span>
          )}
          <span className="when">
            {saved && <Bookmark size={12} fill="currentColor" />}
            {msg.editedAt && "Edited · "}
            {time(msg.createdAt)}
            {mine && !msg.deletedAt && <Status msg={msg} />}
          </span>
        </div>
        {reactions.length > 0 && (
          <button
            title="Reactions"
            className="reactions"
            onClick={(e) => (msg.reactions[me._id] ? doReact(msg, null) : openMenu(e, msg))}
          >
            {reactions.join("")}
            {Object.keys(msg.reactions).length > 1 && <small>{Object.keys(msg.reactions).length}</small>}
          </button>
        )}
      </div>
      {!msg.deletedAt && (
        <Button label="Message actions" className="msgActions" onClick={(e) => openMenu(e, msg)}>
          <Ellipsis />
        </Button>
      )}
    </div>
  );
}

function Composer({ peer, editing, reply, cancel, onSent }) {
  const { send, change, type, me } = useChatStore();
  const [text, write] = useState("");
  const [image, photo] = useState("");
  const [emoji, picker] = useState(false);
  const [busy, lock] = useState(false);
  const input = useRef(null),
    file = useRef(null),
    typing = useRef(null);
  const draft = useRef("");
  useEffect(() => {
    if (editing) {
      draft.current = text;
      write(editing.text || "");
      photo("");
    }
    if (editing || reply) input.current.focus();
  }, [editing, reply]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => clearTimeout(typing.current), []);
  useLayoutEffect(() => {
    input.current.style.height = "auto";
    input.current.style.height = Math.min(110, input.current.scrollHeight) + "px";
  }, [text]);
  function update(value) {
    write(value);
    if (editing) return;
    type(!!value.trim());
    clearTimeout(typing.current);
    typing.current = setTimeout(() => type(false), 1600);
  }
  async function attach(blob) {
    if (!blob) return;
    try {
      photo(await asPhoto(blob));
      input.current.focus();
    } catch (e) {
      toast.error(e.message);
    }
  }
  async function submit(e) {
    e.preventDefault();
    if (busy || (!text.trim() && !image)) return;
    lock(true);
    picker(false);
    type(false);
    try {
      if (editing) await change(editing, "edit", text.trim());
      else await send({ text: text.trim(), image, replyTo: reply?._id });
      write(editing ? draft.current : "");
      photo("");
      cancel();
      onSent();
      requestAnimationFrame(() => input.current?.focus());
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      lock(false);
    }
  }
  return (
    <form className="composer" onSubmit={submit}>
      {emoji && (
        <>
          <button
            type="button"
            className="shield"
            aria-label="Dismiss emoji picker"
            onClick={() => picker(false)}
          />
          <div className="emojiPicker floating">
            {composerEmojis.map((x) => (
              <button
                key={x}
                type="button"
                onClick={() => {
                  update((text + x).slice(0, 4000));
                  picker(false);
                  input.current.focus();
                }}
              >
                {x}
              </button>
            ))}
          </div>
        </>
      )}
      {(reply || editing) && (
        <div className="draftBar">
          {editing ? <Pencil size={17} /> : <CornerUpLeft size={18} />}
          <div className="clip">
            <b>
              {editing
                ? "Edit message"
                : "Reply to " + (reply.senderId === me ? "yourself" : peer.fullName)}
            </b>
            <span className="snippet">{preview(editing || reply)}</span>
          </div>
          <Button
            label="Cancel action"
            onClick={() => {
              if (editing) write(draft.current);
              cancel();
            }}
          >
            <X />
          </Button>
        </div>
      )}
      {image && (
        <div className="draftBar">
          <img src={image} alt="Upload preview" />
          <Button label="Remove photo" onClick={() => photo("")}>
            <X />
          </Button>
        </div>
      )}
      <div className="writeRow">
        <input
          hidden
          type="file"
          accept="image/png,image/jpeg,image/webp"
          ref={file}
          onChange={(e) => {
            attach(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        {!editing && (
          <Button label="Attach photo" disabled={busy} onClick={() => file.current.click()}>
            <ImagePlus />
          </Button>
        )}
        <textarea
          placeholder="Type a message…"
          aria-label="Message"
          rows="1"
          maxLength={4000}
          ref={input}
          value={text}
          disabled={busy}
          onPaste={(e) => {
            if (!editing && e.clipboardData.files[0]) {
              e.preventDefault();
              attach(e.clipboardData.files[0]);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
          }}
          onChange={(e) => update(e.target.value)}
        />
        <Button label="Emoji" disabled={busy} onClick={() => picker(!emoji)}>
          <Smile />
        </Button>
        <button
          className="send"
          disabled={busy || (!image && !text.trim())}
          aria-label={editing ? "Save changes" : "Send message"}
        >
          {busy ? (
            <LoaderCircle className="spin" size={20} />
          ) : editing ? (
            <Check size={22} />
          ) : (
            <Send size={20} />
          )}
        </button>
      </div>
    </form>
  );
}

const none = [];
export function Conversation({
  me,
  peer,
  dialog,
  info,
  toggleInfo,
  media,
  showPhoto,
  star,
  marks,
  pin,
  pinned,
  pendingJump,
  covered,
  clearJump,
}) {
  const { threads, open, loadingThread, change, read, typing, connected } = useChatStore();
  const items = threads[peer._id] || none;
  const [search, find] = useState(false),
    [query, term] = useState(""),
    [index, at] = useState(0);
  const [context, setContext] = useState(null),
    [options, more] = useState(false);
  const [reply, respond] = useState(null),
    [edit, editing] = useState(null);
  const [below, down] = useState(false);
  const log = useRef(null),
    seen = useRef(""),
    stick = useRef(true);
  const byId = new Map(items.map((m) => [m._id, m]));
  const last = items.at(-1);
  const isTyping = typing[peer._id];
  const incoming = items.findLast((m) => m.senderId === peer._id && !m.deletedAt);
  const results = query.trim()
    ? items.filter((m) => !m.deletedAt && m.text?.toLowerCase().includes(query.trim().toLowerCase()))
    : [];
  const selected = results[index]?._id;
  const bottom = () => {
    if (log.current) {
      log.current.scrollTop = log.current.scrollHeight;
      stick.current = true;
      down(false);
    }
  };
  function jump(id) {
    const el = document.getElementById("m" + id);
    if (!el) return;
    el.scrollIntoView({ block: "center" });
    el.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 500 });
  }
  useLayoutEffect(() => {
    if (stick.current || last?.senderId === me._id) bottom();
    else down(true);
  }, [last?._id, isTyping, me._id, last?.senderId]);
  // Font loading, the virtual keyboard and draft previews change the visible area.
  // Stay at the bottom only when the reader has not scrolled up.
  useLayoutEffect(() => {
    const area = log.current;
    const follow = () => {
      if (stick.current && area === log.current) bottom();
    };
    const observer = new ResizeObserver(follow);
    observer.observe(area);
    document.fonts.ready.then(follow);
    window.addEventListener("resize", follow);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", follow);
    };
  }, []);
  useEffect(() => {
    if (selected) jump(selected);
  }, [selected]);
  useEffect(() => {
    if (!pendingJump || loadingThread || !items.length) return;
    jump(pendingJump);
    clearJump();
  }, [pendingJump, clearJump, loadingThread, items.length]);
  useEffect(() => {
    const view = () => {
      if (
        !covered &&
        !(info && window.innerWidth < 1280) &&
        !document.hidden &&
        document.hasFocus() &&
        !below &&
        !loadingThread &&
        incoming &&
        seen.current !== incoming._id &&
        connected
      ) {
        seen.current = incoming._id;
        read(peer._id, incoming._id);
      }
    };
    if (!connected) seen.current = "";
    view();
    window.addEventListener("focus", view);
    document.addEventListener("visibilitychange", view);
    return () => {
      window.removeEventListener("focus", view);
      document.removeEventListener("visibilitychange", view);
    };
  }, [incoming, loadingThread, peer._id, below, read, connected, info, covered]);
  useEffect(() => {
    function close(e) {
      if (e.key === "Escape") {
        setContext(null);
        more(false);
        find(false);
        term("");
      }
    }
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, []);
  const openMenu = (e, msg) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setContext({
      id: msg._id,
      left: Math.max(8, Math.min(window.innerWidth - 260, rect.left - 80)),
      top: Math.max(6, Math.min(window.innerHeight - 298, rect.bottom + 2)),
    });
  };
  const current = byId.get(context?.id);
  function react(m, x) {
    setContext(null);
    change(m, "reaction", m.reactions?.[me._id] === x ? null : x).catch((e) =>
      toast.error(errorText(e)),
    );
  }
  return (
    <section className="conversation">
      <header className="chatHead">
        <Button label="Back to chats" className="mobileBack" onClick={() => open(null)}>
          <ArrowLeft />
        </Button>
        <button className="who" onClick={toggleInfo}>
          <Avatar user={peer} size={44} show />
          <div>
            <h2>{peer.fullName}</h2>
            <span className={peer.online ? "onlineText" : ""}>
              {me._id === "demo" && <small className="guestLinkMode">Demo · </small>}
              {isTyping ? "Typing…" : peer.online ? "Online" : "Offline"}
            </span>
          </div>
        </button>
        {me._id === "demo" && (
          <Link className="guestLink" to="/login">
            Sign in
          </Link>
        )}
        <Button
          label="Search messages"
          className={search ? "lit" : ""}
          onClick={() => {
            find(!search);
            term("");
          }}
        >
          <Search />
        </Button>
        <Button label="Contact details" className={info ? "lit" : ""} onClick={toggleInfo}>
          <PanelRight />
        </Button>
        <Button label="Conversation options" onClick={() => more(!options)}>
          <EllipsisVertical />
        </Button>
        {options && (
          <>
            <button className="shield" aria-label="Close options" onClick={() => more(false)} />
            <div className="floating actions topActions" onClick={() => more(false)}>
              <button onClick={toggleInfo}>
                <UserRound />
                Contact info
              </button>
              <button onClick={pin}>
                <Pin />
                {pinned ? "Unpin chat" : "Pin chat"}
              </button>
              <button onClick={media}>
                <Images />
                Shared photos
              </button>
              <button className="danger" onClick={() => dialog("remove")}>
                <Trash2 />
                Remove contact
              </button>
            </div>
          </>
        )}
      </header>
      {search && (
        <section className="findBar">
          <Search size={18} />
          <input
            type="search"
            autoFocus
            placeholder="Search this chat"
            value={query}
            onChange={(e) => {
              term(e.target.value);
              at(0);
            }}
          />
          {query && <small>{results.length ? index + 1 + " of " + results.length : "No results"}</small>}
          <Button
            label="Previous match"
            disabled={!results.length}
            onClick={() => at((index + results.length - 1) % results.length)}
          >
            <ArrowUp />
          </Button>
          <Button
            label="Next match"
            disabled={!results.length}
            onClick={() => at((index + 1) % results.length)}
          >
            <ArrowDown />
          </Button>
          <Button
            label="Close search"
            onClick={() => {
              find(false);
              term("");
            }}
          >
            <X />
          </Button>
        </section>
      )}
      <div className="chatPaper">
        <Wallpaper />
        <div
          className="scroll history"
          role="log"
          aria-label="Conversation"
          ref={log}
          onScroll={(e) => {
            const el = e.currentTarget;
            stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 72;
            down(!stick.current);
          }}
        >
          {items.length === 0 && (
            <div className="start">
              <Avatar user={peer} size={64} />
              <h2>{peer.fullName}</h2>
              <p>{loadingThread ? "Loading…" : "Say hello to start your conversation."}</p>
            </div>
          )}
          {items.map((msg, i) => {
            const label = day(msg.createdAt);
            const showDay = !i || label !== day(items[i - 1].createdAt);
            return (
              <Fragment key={msg._id}>
                {showDay && <div className="dateTag">{label}</div>}
                <Message
                  {...{ msg, me, contact: peer, openMenu, jump, openPhoto: showPhoto, doReact: react }}
                  prior={byId.get(msg.replyTo)}
                  last={
                    msg.senderId !== items[i + 1]?.senderId || day(items[i + 1]?.createdAt) !== label
                  }
                  match={selected === msg._id}
                  saved={marks.includes(msg._id)}
                />
              </Fragment>
            );
          })}
          {isTyping && (
            <div className="line">
              <Avatar user={peer} size={31} />
              <div className="bubble typing">
                <i />
                <i />
                <i />
              </div>
            </div>
          )}
        </div>
        {below && (
          <Button className="toEnd" label="Jump to latest" onClick={bottom}>
            <ArrowDown />
          </Button>
        )}
        <Composer
          peer={peer}
          editing={edit}
          reply={reply}
          cancel={() => {
            editing(null);
            respond(null);
          }}
          onSent={bottom}
        />
      </div>
      {current && !current.deletedAt && (
        <>
          <button className="shield" onClick={() => setContext(null)} aria-label="Close message menu" />
          <section
            className="floating actions msgMenu"
            style={{ top: context.top, left: context.left }}
            onClick={() => setContext(null)}
          >
            <div className="quickReact">
              {emojis.map((x) => (
                <button
                  key={x}
                  aria-pressed={current.reactions?.[me._id] === x}
                  onClick={() => react(current, x)}
                >
                  {x}
                </button>
              ))}
            </div>
            <button
              onClick={() => {
                editing(null);
                respond(current);
              }}
            >
              <CornerUpLeft />
              Reply
            </button>
            <button onClick={() => star(current)}>
              <Bookmark />
              {marks.includes(current._id) ? "Remove from saved" : "Save message"}
            </button>
            {current.text && (
              <button
                onClick={() =>
                  navigator.clipboard
                    .writeText(current.text)
                    .then(() => toast.success("Copied"))
                    .catch(() => toast.error("Could not copy"))
                }
              >
                <Copy />
                Copy text
              </button>
            )}
            {current.senderId === me._id && (
              <>
                <button
                  onClick={() => {
                    respond(null);
                    editing(current);
                  }}
                >
                  <Pencil />
                  Edit message
                </button>
                <button className="danger" onClick={() => dialog("delete", current)}>
                  <Trash2 />
                  Delete for both
                </button>
              </>
            )}
          </section>
        </>
      )}
    </section>
  );
}
