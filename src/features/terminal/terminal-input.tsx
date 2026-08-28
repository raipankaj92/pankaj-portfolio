"use client";
import type { KeyboardEvent, RefObject } from "react";

interface TerminalInputProps { input: string; inputRef: RefObject<HTMLInputElement | null>; onChange: (value: string) => void; onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void; }

export function TerminalInput({ input, inputRef, onChange, onKeyDown }: TerminalInputProps) {
  return <label className="terminal-input-row"><span className="terminal-prompt shrink-0">pankaj@portfolio:~$</span><span className="relative min-w-0 flex-1"><input ref={inputRef} aria-label="Terminal command input" autoCapitalize="none" autoComplete="off" autoCorrect="off" className="terminal-input" onChange={(event) => onChange(event.target.value)} onKeyDown={onKeyDown} placeholder="" spellCheck={false} value={input} />{!input && <span aria-hidden="true" className="terminal-cursor" />}</span></label>;
}
