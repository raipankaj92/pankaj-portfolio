import type { portfolio } from "@/lib/portfolio";

export type TerminalEntryKind = "system" | "command" | "output" | "error";

export interface TerminalEntry { id: string; kind: TerminalEntryKind; content: string; }
export interface CommandContext { portfolio: typeof portfolio; registry: CommandRegistry; }
export interface TerminalCommand { name: string; aliases?: string[]; description: string; execute: (context: CommandContext, args: string[]) => CommandResult | Promise<CommandResult>; }
export interface CommandRegistry { commands: readonly TerminalCommand[]; find: (name: string) => TerminalCommand | undefined; }
export type CommandResult =
  | { type: "output"; content: string }
  | { type: "error"; content: string }
  | { type: "clear" };
