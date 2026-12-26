import { useEffect } from "react";
import { Route, Routes, Navigate } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { useAuthStore } from "./store/useAuthStore";
import { useThemeStore } from "./store/useThemeStore";
import { HomePage } from "./pages/HomePage";
import { Account } from "./pages/Account";
import { Logo } from "./components/shared";
import { visitor } from "./lib/demo";

export function App() {
  const { check, user, checking } = useAuthStore();
  const { theme } = useThemeStore();
  useEffect(() => {
    check();
  }, [check]);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  if (checking)
    return (
      <main className="splash">
        <Logo />
      </main>
    );
  return (
    <>
      <Routes>
        {["/", "/settings", "/profile"].map((path) => (
          <Route
            key={path}
            path={path}
            element={<HomePage key={user?._id || "demo"} me={user || visitor} />}
          />
        ))}
        {["login", "signup"].map((route) => (
          <Route
            key={route}
            path={"/" + route}
            element={
              user ? <Navigate to="/" replace /> : <Account key={route} signup={route === "signup"} />
            }
          />
        ))}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toaster position="top-center" toastOptions={{ duration: 3200, style: { fontSize: 14 } }} />
    </>
  );
}
