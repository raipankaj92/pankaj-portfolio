"use client";
import { useCallback, useRef, useState } from "react";

export function useCommandHistory() {
  const historyRef = useRef<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number | null>(null);
  const add = useCallback((command: string) => { if (historyRef.current.at(-1) !== command) historyRef.current.push(command); setHistoryIndex(null); }, []);
  const previous = useCallback(() => { const history = historyRef.current; if (!history.length) return ""; const nextIndex = historyIndex === null ? history.length - 1 : Math.max(0, historyIndex - 1); setHistoryIndex(nextIndex); return history[nextIndex]; }, [historyIndex]);
  const next = useCallback(() => { const history = historyRef.current; if (historyIndex === null || !history.length) return ""; const nextIndex = historyIndex + 1; if (nextIndex >= history.length) { setHistoryIndex(null); return ""; } setHistoryIndex(nextIndex); return history[nextIndex]; }, [historyIndex]);
  return { add, previous, next, resetNavigation: () => setHistoryIndex(null) };
}
