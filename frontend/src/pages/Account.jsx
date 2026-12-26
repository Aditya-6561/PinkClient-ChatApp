import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, Eye, EyeOff, ShieldCheck } from "lucide-react";
import { useAuthStore } from "../store/useAuthStore";
import { errorText } from "../store/useChatStore";
import { axiosInstance as api } from "../lib/axios";
import { Logo, Button } from "../components/shared";

export function Account({ signup }) {
  const login = useAuthStore((s) => s.login);
  const [data, set] = useState({ email: "", password: "", fullName: "", otp: "" });
  const [pending, verify] = useState(null);
  const [busy, saving] = useState(false);
  const [err, error] = useState("");
  const [show, reveal] = useState(false);
  const field = (key) => ({
    value: data[key],
    required: true,
    onChange: (e) => set({ ...data, [key]: e.target.value }),
  });
  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    saving(true);
    error("");
    try {
      if (pending) await login("verifyotp", { otp: data.otp, challenge: pending.challenge });
      else if (signup) {
        const res = await api.post("/auth/signup", data);
        verify(res.data);
      } else await login("login", { email: data.email, password: data.password });
    } catch (e) {
      error(errorText(e));
    } finally {
      saving(false);
    }
  };
  return (
    <main className="account">
      <section>
        <Link to="/" className="wordmark">
          <Logo />
          PinkClient
        </Link>
        <form onSubmit={submit}>
          {pending && <ShieldCheck size={38} className="accentText" />}
          <h1>{pending ? "Check your code" : signup ? "Create an account" : "Welcome back"}</h1>
          <p>
            {pending
              ? (pending.delivery === "terminal"
                  ? "Find your six-digit code in the backend terminal."
                  : "Enter the code sent to " + data.email) + " It expires in five minutes."
              : signup
                ? "Start a private conversation with your people."
                : "Sign in to pick up where you left off."}
          </p>
          {pending ? (
            <label>
              Verification code
              <input
                {...field("otp")}
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="000000"
                maxLength={6}
                pattern="[0-9]{6}"
                autoFocus
              />
            </label>
          ) : (
            <>
              {signup && (
                <label>
                  Full name
                  <input
                    placeholder="Your name"
                    autoComplete="name"
                    {...field("fullName")}
                    maxLength={60}
                  />
                </label>
              )}
              <label>
                Email address
                <input
                  placeholder="you@example.com"
                  type="email"
                  autoComplete="email"
                  {...field("email")}
                />
              </label>
              <label>
                Password
                <div className="password">
                  <input
                    placeholder={signup ? "At least 8 characters" : "Your password"}
                    type={show ? "text" : "password"}
                    autoComplete={signup ? "new-password" : "current-password"}
                    minLength={signup ? 8 : 1}
                    {...field("password")}
                  />
                  <Button label={show ? "Hide password" : "Show password"} onClick={() => reveal(!show)}>
                    {show ? <EyeOff /> : <Eye />}
                  </Button>
                </div>
              </label>
            </>
          )}
          {err && (
            <p className="error" role="alert">
              {err}
            </p>
          )}
          <button className="primary" disabled={busy}>
            {busy ? "Please wait…" : pending ? "Verify & sign in" : signup ? "Send code" : "Sign in"}
            <ArrowRight size={18} />
          </button>
          {pending ? (
            <button
              type="button"
              className="linkBtn"
              onClick={() => {
                error("");
                verify(null);
                set({ ...data, otp: "" });
              }}
            >
              Change email or request a new code
            </button>
          ) : (
            <div>
              {signup ? "Have an account? " : "New to PinkClient? "}
              <Link to={signup ? "/login" : "/signup"}>{signup ? "Sign in" : "Create account"}</Link>
            </div>
          )}
        </form>
        <Link className="demoBack" to="/">
          <ArrowLeft size={16} /> Back to demo
        </Link>
      </section>
      <aside className="poster">
        <img src="/demo/15.webp" alt="A boat on a mountain lake" />
        <div>
          <span>Are we still on for the weekend trip? 👀</span>
          <span>Already packing! 🏔️</span>
        </div>
      </aside>
    </main>
  );
}
