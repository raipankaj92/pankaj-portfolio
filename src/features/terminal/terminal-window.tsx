"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { portfolio } from "@/lib/portfolio";
import { commands } from "./commands";
import { executeCommand, getAssistantQuestion, getCommandSuggestions } from "./engine";
import { AssistantStreamInterruptedError, formatAssistantStreamContent, requestPortfolioAssistant, streamPortfolioAssistant } from "@/features/assistant/client";
import { createCommandRegistry } from "./registry";
import type { CommandContext, TerminalEntry } from "./types";
import { useCommandHistory } from "./use-command-history";

const registry = createCommandRegistry(commands);
const context: CommandContext = { portfolio, registry };
const welcomeEntries: TerminalEntry[] = [{ id: "welcome", kind: "system", content: `Welcome to ${portfolio.profile.name}'s portfolio.` }, { id: "hint", kind: "system", content: "Type 'help' to see available commands." }];
const createEntry = (kind: TerminalEntry["kind"], content: string): TerminalEntry => ({ id: crypto.randomUUID(), kind, content });

export function TerminalWindow() {
  const inputRef = useRef<HTMLInputElement>(null);
  const assistantRequestRef = useRef<AbortController | null>(null);
  const [entries, setEntries] = useState<TerminalEntry[]>(welcomeEntries);
  const [input, setInput] = useState("");
  const { add, previous, next, resetNavigation } = useCommandHistory();
  const suggestions = useMemo(() => getCommandSuggestions(input, context), [input]);
  useEffect(() => { inputRef.current?.focus(); return () => assistantRequestRef.current?.abort(); }, []);
  const focusInput = useCallback(() => inputRef.current?.focus(), []);
  const submit = useCallback(async () => {
    const command = input.trim();
    if (!command) return;
    add(command);
    const assistantQuestion = getAssistantQuestion(command, context);
    if (assistantQuestion) {
      assistantRequestRef.current?.abort();
      const controller = new AbortController();
      assistantRequestRef.current = controller;
      const outputId = crypto.randomUUID();
      let content = "";
      setInput("");
      setEntries((current) => [...current, createEntry("command", command), { id: outputId, kind: "output", content: formatAssistantStreamContent("") }]);
      try {
        await streamPortfolioAssistant(assistantQuestion, {
          signal: controller.signal,
          onChunk: (chunk) => { content += chunk; setEntries((current) => current.map((entry) => entry.id === outputId ? { ...entry, content: formatAssistantStreamContent(content) } : entry)); },
          onComplete: (sources) => setEntries((current) => current.map((entry) => entry.id === outputId ? { ...entry, content: formatAssistantStreamContent(content, sources) } : entry)),
        });
      } catch (error) {
        if (controller.signal.aborted) return;
        if (error instanceof AssistantStreamInterruptedError && error.contentReceived) setEntries((current) => current.map((entry) => entry.id === outputId ? { ...entry, content: formatAssistantStreamContent(content) + "\n\nResponse interrupted." } : entry));
        else {
          const fallback = await requestPortfolioAssistant(assistantQuestion, context.portfolio);
          setEntries((current) => current.map((entry) => entry.id === outputId ? { ...entry, content: fallback } : entry));
        }
      } finally { if (assistantRequestRef.current === controller) assistantRequestRef.current = null; }
      return;
    }
    const result = await executeCommand(command, context);
    setInput("");
    if (result.type === "clear") setEntries([]);
    else setEntries((current) => [...current, createEntry("command", command), createEntry("output", result.content)]);
  }, [add, input]);
  const selectSuggestion = useCallback((suggestion: string) => { setInput(suggestion); resetNavigation(); focusInput(); }, [focusInput, resetNavigation]);

  return <section aria-label="Interactive developer portfolio terminal" className="w-full max-w-5xl overflow-hidden rounded-xl border border-zinc-700/80 bg-zinc-950 shadow-2xl shadow-black/30" onMouseDown={focusInput}>
    <header className="flex items-center gap-3 border-b border-zinc-800 bg-zinc-900/80 px-4 py-3"><div aria-hidden="true" className="flex gap-1.5"><span className="size-2.5 rounded-full bg-red-400/80" /><span className="size-2.5 rounded-full bg-amber-300/80" /><span className="size-2.5 rounded-full bg-emerald-400/80" /></div><p className="min-w-0 truncate font-mono text-xs text-zinc-400">portfolio — terminal</p></header>
    <div className="flex min-h-[min(68vh,42rem)] flex-col p-4 sm:p-6"><div aria-live="polite" className="min-h-0 flex-1 space-y-3 overflow-y-auto font-mono text-sm leading-6 text-zinc-300">{entries.map((entry) => <p key={entry.id} className={entry.kind === "command" ? "text-emerald-300" : "whitespace-pre-wrap break-words"}>{entry.kind === "command" ? <><span className="text-emerald-500">~/portfolio $ </span>{entry.content}</> : entry.content}</p>)}</div>
      <div className="relative mt-5 border-t border-zinc-800 pt-4"><label className="flex items-center gap-2 font-mono text-sm text-zinc-200"><span className="shrink-0 text-emerald-400">~/portfolio $</span><input ref={inputRef} aria-label="Terminal command input" autoCapitalize="none" autoComplete="off" autoCorrect="off" className="min-w-0 flex-1 bg-transparent text-zinc-100 outline-none placeholder:text-zinc-600" onChange={(event) => { setInput(event.target.value); resetNavigation(); }} onKeyDown={(event) => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "l") { event.preventDefault(); setEntries([]); } else if (event.key === "Enter") { event.preventDefault(); void submit(); } else if (event.key === "ArrowUp") { event.preventDefault(); setInput(previous()); } else if (event.key === "ArrowDown") { event.preventDefault(); setInput(next()); } else if (event.key === "Tab" && suggestions.length) { event.preventDefault(); selectSuggestion(suggestions[0]); } }} placeholder="Enter a command" spellCheck={false} value={input} /></label>
        {suggestions.length > 0 && <div className="mt-3 flex flex-wrap gap-2" aria-label="Command suggestions">{suggestions.map((suggestion) => <button key={suggestion} className="rounded border border-zinc-700 px-2 py-1 font-mono text-xs text-zinc-300 outline-none hover:border-zinc-500 focus-visible:ring-2 focus-visible:ring-emerald-400" onClick={() => selectSuggestion(suggestion)} type="button">{suggestion}</button>)}<span className="self-center font-mono text-xs text-zinc-500">Tab to complete</span></div>}
      </div></div>
  </section>;
}
