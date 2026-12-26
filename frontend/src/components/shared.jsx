import { useEffect, useRef } from "react";
import { MessageCircleMore, X, Check, CheckCheck } from "lucide-react";

export function Logo() {
  return (
    <span className="brandMark">
      <MessageCircleMore size={28} fill="white" strokeWidth={2.2} />
    </span>
  );
}
export function Avatar({ user, size = 44, show = false }) {
  const initials = user?.fullName
    ?.split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  return (
    <span className="face" style={{ width: size, height: size, fontSize: size * 0.36 }}>
      {user?.profilePic ? <img src={user.profilePic} alt={user.fullName} /> : initials}
      {show && user?.online && <i className="presence" />}
    </span>
  );
}
export function Button({ label, children, className = "", ...props }) {
  return (
    <button type="button" className={"icon " + className} aria-label={label} title={label} {...props}>
      {children}
    </button>
  );
}
export function Status({ msg }) {
  const status = msg.readAt ? "Read" : msg.deliveredAt ? "Delivered" : "Sent";
  const Mark = status === "Sent" ? Check : CheckCheck;
  return (
    <span aria-label={status} title={status} className={"statusMark " + status}>
      <Mark size={16} strokeWidth={2.2} />
    </span>
  );
}
export function Modal({ title, close, children, wide = false }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      className={"sheet " + (wide ? "wide" : "")}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div>
        <div className="between sheetHead">
          <h2>{title}</h2>
          <Button label="Close" onClick={close}>
            <X />
          </Button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
