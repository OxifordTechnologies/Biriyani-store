"use client";

import { createContext, useContext, useEffect, useState } from "react";
import type { AdminLang } from "@/lib/admin-i18n";

const STORAGE_KEY = "chankile-admin-lang";

interface AdminLangContextValue {
  lang: AdminLang;
  setLang: (next: AdminLang) => void;
}

const AdminLangContext = createContext<AdminLangContextValue>({
  lang: "en",
  setLang: () => {},
});

export function AdminLangProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<AdminLang>("en");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "ml" || saved === "en") setLangState(saved);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const setLang = (next: AdminLang) => {
    setLangState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <AdminLangContext.Provider value={{ lang, setLang }}>
      {children}
    </AdminLangContext.Provider>
  );
}

export function useAdminLang() {
  return useContext(AdminLangContext);
}
