import { create } from "zustand";
import { THEMES } from "../constants";
const initial = localStorage.getItem("chat-theme");
export const useThemeStore = create((set) => ({
  theme: THEMES.includes(initial) ? initial : "pinkclient",
  setTheme: (theme) => {
    localStorage.setItem("chat-theme", theme);
    set({ theme });
  },
}));
