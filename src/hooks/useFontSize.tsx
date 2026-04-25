import { createContext, useContext, useEffect, useState, ReactNode } from "react";

type Ctx = { size: number; inc: () => void; dec: () => void; reset: () => void };
const FontSizeContext = createContext<Ctx | null>(null);

const MIN = 12;
const MAX = 22;
const DEFAULT = 16;
const KEY = "app-font-size";

export const FontSizeProvider = ({ children }: { children: ReactNode }) => {
  const [size, setSize] = useState<number>(() => {
    const v = parseInt(localStorage.getItem(KEY) || "");
    return isNaN(v) ? DEFAULT : v;
  });

  useEffect(() => {
    document.documentElement.style.fontSize = `${size}px`;
    localStorage.setItem(KEY, String(size));
  }, [size]);

  return (
    <FontSizeContext.Provider
      value={{
        size,
        inc: () => setSize(s => Math.min(MAX, s + 1)),
        dec: () => setSize(s => Math.max(MIN, s - 1)),
        reset: () => setSize(DEFAULT),
      }}
    >
      {children}
    </FontSizeContext.Provider>
  );
};

export const useFontSize = () => {
  const ctx = useContext(FontSizeContext);
  if (!ctx) throw new Error("useFontSize must be used within FontSizeProvider");
  return ctx;
};
