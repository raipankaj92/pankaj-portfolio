import type { CommandRegistry, TerminalCommand } from "./types";

export function createCommandRegistry(commands: readonly TerminalCommand[]): CommandRegistry {
  const commandLookup = new Map<string, TerminalCommand>();
  for (const command of commands) {
    commandLookup.set(command.name.toLowerCase(), command);
    command.aliases?.forEach((alias) => commandLookup.set(alias.toLowerCase(), command));
  }
  return { commands, find: (name) => commandLookup.get(name.toLowerCase()) };
}
