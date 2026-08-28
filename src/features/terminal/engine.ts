import type { CommandContext, CommandResult } from "./types";
import { createPortfolioTools, isPortfolioAssistantInput } from "@/features/assistant";
import { requestPortfolioAssistant } from "@/features/assistant/client";

export interface ParsedCommand {
  originalInput: string;
  normalizedInput: string;
  commandName: string;
  args: string[];
}

export function parseCommand(rawInput: string): ParsedCommand | null {
  const originalInput = rawInput;
  const tokens = rawInput.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return null;

  const normalizedTokens = tokens.map((token) => token.toLowerCase());
  return {
    originalInput,
    normalizedInput: normalizedTokens.join(" "),
    commandName: normalizedTokens[0],
    args: normalizedTokens.slice(1),
  };
}

export async function executeCommand(rawInput: string, context: CommandContext): Promise<CommandResult> {
  const parsed = parseCommand(rawInput);
  if (!parsed) return { type: "clear" };

  const command = context.registry.find(parsed.commandName);
  if (command) return await command.execute(context, parsed.args);
  const tools = createPortfolioTools(context.portfolio);
  if (isPortfolioAssistantInput(parsed.originalInput, tools)) {
    return { type: "output", content: await requestPortfolioAssistant(parsed.originalInput, context.portfolio) };
  }
  return { type: "error", content: `Command not found: ${rawInput.trim()}\nType 'help' to see available commands.` };
}

export function getAssistantQuestion(rawInput: string, context: CommandContext) {
  const parsed = parseCommand(rawInput);
  if (!parsed) return undefined;
  if (parsed.commandName === "ask" && context.registry.find("ask")) return parsed.args.join(" ").trim() || undefined;
  if (context.registry.find(parsed.commandName)) return undefined;
  return isPortfolioAssistantInput(parsed.originalInput, createPortfolioTools(context.portfolio)) ? parsed.originalInput : undefined;
}

export function getCommandSuggestions(input: string, context: CommandContext): string[] {
  const tokens = input.trimStart().toLowerCase().split(/\s+/);
  const commandQuery = tokens[0];
  if (!commandQuery) return [];

  if (tokens.length === 1 && !input.endsWith(" ")) {
    return context.registry.commands.filter((command) => command.name.startsWith(commandQuery) || command.aliases?.some((alias) => alias.startsWith(commandQuery))).map((command) => command.name);
  }

  const command = context.registry.find(commandQuery);
  const projectQuery = tokens[1] ?? "";
  if (!command || !["projects", "architecture", "deepdive", "challenge", "stack", "links"].includes(command.name)) return [];
  return context.portfolio.projects.filter((project) => project.slug.startsWith(projectQuery)).map((project) => `${command.name} ${project.slug}`);
}
