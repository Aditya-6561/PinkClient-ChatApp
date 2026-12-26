import { create } from "zustand";
import { axiosInstance as api } from "../lib/axios";
import { useChatStore } from "./useChatStore";

export const useAuthStore = create((set) => ({
  user: null,
  checking: true,
  check: async () => {
    try {
      const { data } = await api.get("/auth/check", { timeout: 5000 });
      set({ user: data });
    } catch {
      set({ user: null });
    } finally {
      set({ checking: false });
    }
  },
  login: async (endpoint, payload) => {
    const { data } = await api.post("/auth/" + endpoint, payload);
    useChatStore.getState().close();
    set({ user: data });
  },
  logout: async () => {
    try {
      await api.post("/auth/logout");
    } catch (err) {
      if (err.response?.status !== 401) throw err;
    }
    useChatStore.getState().close();
    set({ user: null });
  },
  update: async (payload) => {
    const { data } = await api.put("/auth/updateProfile", payload);
    set({ user: data });
  },
}));
