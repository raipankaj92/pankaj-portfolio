import type { TerminalEntry } from "./types";

interface TerminalOutputProps { entries: TerminalEntry[]; }

function renderContent(content: string) {
  const parts = content.split(/(https?:\/\/[^\s]+)/g);
  return parts.map((part, index) => part.startsWith("http") ? <a className="terminal-link" href={part} key={`${part}-${index}`} rel="noreferrer" target="_blank">{part}</a> : part);
}

export function TerminalOutput({ entries }: TerminalOutputProps) {
  return <div aria-live="polite" className="space-y-4 text-[0.8125rem] leading-6 sm:text-sm sm:leading-7">{entries.map((entry) => <p className={entry.kind === "command" ? "terminal-command" : entry.kind === "error" ? "terminal-error" : "terminal-output"} key={entry.id}>{entry.kind === "command" ? <><span className="terminal-prompt">pankaj@portfolio:~$</span>{" "}{entry.content}</> : renderContent(entry.content)}</p>)}</div>;
}
