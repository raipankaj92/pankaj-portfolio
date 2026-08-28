"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { portfolio } from "@/lib/portfolio";
import { commands } from "./commands";
import { executeCommand, getAssistantQuestion, getCommandSuggestions } from "./engine";
import { AssistantStreamInterruptedError, formatAssistantStreamContent, requestPortfolioAssistant, streamPortfolioAssistant } from "@/features/assistant/client";
import { createCommandRegistry } from "./registry";
import { TerminalInput } from "./terminal-input";
import { TerminalOutput } from "./terminal-output";
import type { CommandContext, TerminalEntry } from "./types";
import { useCommandHistory } from "./use-command-history";

const registry = createCommandRegistry(commands);
const context: CommandContext = { portfolio, registry };
const welcomeEntries: TerminalEntry[] = [
  { id: "welcome", kind: "system", content: `Welcome to ${portfolio.profile.name}'s portfolio.` },
  { id: "hint", kind: "system", content: "Type 'help' to explore, or ask a natural-language question." },
];

function createEntry(kind: TerminalEntry["kind"], content: string): TerminalEntry {
  return { id: crypto.randomUUID(), kind, content };
}

export function TerminalShell() {
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const outputEndRef = useRef<HTMLDivElement>(null);
  const shouldAutoScrollRef = useRef(true);
  const assistantRequestRef = useRef<AbortController | null>(null);
  const [entries, setEntries] = useState<TerminalEntry[]>(welcomeEntries);
  const [input, setInput] = useState("");
  const [suggestionsDismissed, setSuggestionsDismissed] = useState(false);
  const { add, previous, next, resetNavigation } = useCommandHistory();
  const suggestions = useMemo(() => getCommandSuggestions(input, context), [input]);
  const visibleSuggestions = suggestionsDismissed ? [] : suggestions;

  useEffect(() => {
    inputRef.current?.focus();
    return () => assistantRequestRef.current?.abort();
  }, []);

  useEffect(() => {
    if (shouldAutoScrollRef.current) {
      outputEndRef.current?.scrollIntoView({ block: "end" });
    }
  }, [entries]);

  const focusInput = useCallback(() => inputRef.current?.focus(), []);
  const clear = useCallback(() => setEntries([]), []);
  const submit = useCallback(async (commandInput = input) => {
    const originalInput = commandInput;
    if (!originalInput.trim()) return;
    shouldAutoScrollRef.current = true;
    add(originalInput);
    const assistantQuestion = getAssistantQuestion(originalInput, context);
    if (assistantQuestion) {
      assistantRequestRef.current?.abort();
      const controller = new AbortController();
      assistantRequestRef.current = controller;
      const outputId = crypto.randomUUID();
      let content = "";
      setInput("");
      setEntries((current) => [...current, createEntry("command", originalInput), { id: outputId, kind: "output", content: formatAssistantStreamContent("") }]);
      try {
        await streamPortfolioAssistant(assistantQuestion, {
          signal: controller.signal,
          onChunk: (chunk) => { content += chunk; setEntries((current) => current.map((entry) => entry.id === outputId ? { ...entry, content: formatAssistantStreamContent(content) } : entry)); },
          onComplete: (sources) => setEntries((current) => current.map((entry) => entry.id === outputId ? { ...entry, content: formatAssistantStreamContent(content, sources) } : entry)),
        });
      } catch (error) {
        if (controller.signal.aborted) return;
        if (error instanceof AssistantStreamInterruptedError && error.contentReceived) {
          setEntries((current) => current.map((entry) => entry.id === outputId ? { ...entry, content: formatAssistantStreamContent(content) + "\n\nResponse interrupted." } : entry));
        } else {
          const fallback = await requestPortfolioAssistant(assistantQuestion, context.portfolio);
          setEntries((current) => current.map((entry) => entry.id === outputId ? { ...entry, content: fallback } : entry));
        }
      } finally { if (assistantRequestRef.current === controller) assistantRequestRef.current = null; }
      return;
    }
    const result = await executeCommand(originalInput, context);
    setInput("");
    if (result.type === "clear") { clear(); return; }
    setEntries((current) => [...current, createEntry("command", originalInput), createEntry(result.type, result.content)]);
  }, [add, clear, input]);
  const selectSuggestion = useCallback((suggestion: string) => {
    setInput(suggestion);
    setSuggestionsDismissed(false);
    resetNavigation();
    focusInput();
  }, [focusInput, resetNavigation]);

  return (
    <section aria-label="Interactive developer portfolio terminal" className="terminal-window" onClick={(event) => {
      const target = event.target as HTMLElement;
      if (target.closest("button, input") || window.getSelection()?.toString()) return;
      focusInput();
    }}>
      <header className="terminal-header">
        <div aria-hidden="true" className="flex shrink-0 items-center gap-2">
          <span className="terminal-control bg-[#ff5f57]" />
          <span className="terminal-control bg-[#febc2e]" />
          <span className="terminal-control bg-[#28c840]" />
        </div>
        <p className="min-w-0 truncate text-center text-xs text-zinc-400 sm:text-sm">pankaj@portfolio: ~</p>
        <span className="hidden shrink-0 items-center gap-2 text-xs text-emerald-300 sm:flex"><span aria-hidden="true" className="size-1.5 rounded-full bg-emerald-400" />ready</span>
      </header>
      <div className="terminal-body">
        <div className="terminal-scroll-area" onScroll={(event) => {
          const { scrollHeight, scrollTop, clientHeight } = event.currentTarget;
          shouldAutoScrollRef.current = scrollHeight - scrollTop - clientHeight < 24;
        }} ref={scrollAreaRef}><TerminalOutput entries={entries} /><div ref={outputEndRef} /></div>
        <div className="terminal-composer">
          <TerminalInput input={input} inputRef={inputRef} onChange={(value) => { setInput(value); setSuggestionsDismissed(false); resetNavigation(); }} onKeyDown={(event) => {
            if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "l") { event.preventDefault(); clear(); }
            else if (event.key === "Enter") { event.preventDefault(); void submit(visibleSuggestions.length === 1 ? visibleSuggestions[0] : input); }
            else if (event.key === "ArrowUp") { event.preventDefault(); setInput(previous()); }
            else if (event.key === "ArrowDown") { event.preventDefault(); setInput(next()); }
            else if (event.key === "Escape") { setSuggestionsDismissed(true); }
            else if (event.key === "Tab" && visibleSuggestions.length > 0) { event.preventDefault(); selectSuggestion(visibleSuggestions[0]); }
          }} />
          {visibleSuggestions.length > 0 && <div aria-label="Command suggestions" className="mt-4 flex flex-wrap items-center gap-2">{visibleSuggestions.map((suggestion) => <button className="terminal-suggestion" key={suggestion} onClick={() => selectSuggestion(suggestion)} type="button">{suggestion}</button>)}<span className="text-xs text-zinc-500">Tab to complete</span></div>}
        </div>
      </div>
    </section>
  );
}
