import type { portfolio } from "@/lib/portfolio";

export type AssistantIntent = "profile" | "skills" | "experience" | "education" | "projects" | "project-details" | "architecture" | "contact" | "github" | "unsupported";
export type PortfolioData = typeof portfolio;
export type PortfolioProject = PortfolioData["projects"][number];

export interface PortfolioTools {
  getProfile: () => PortfolioData["profile"];
  getEducation: () => PortfolioData["education"];
  getExperience: () => PortfolioData["experiences"];
  getSkills: () => PortfolioData["skills"];
  getProjects: () => PortfolioData["projects"];
  getProject: (projectId: string) => PortfolioProject | undefined;
  getProjectArchitecture: (projectId: string) => PortfolioProject["architecture"] | undefined;
  getContact: () => PortfolioData["contact"];
  resolveProject: (query: string) => PortfolioProject | undefined;
}

export interface AssistantResponse {
  intent: AssistantIntent;
  content: string;
  sources: string[];
}

export interface AssistantEngine {
  answer: (query: string, tools: PortfolioTools) => Promise<AssistantResponse>;
}
