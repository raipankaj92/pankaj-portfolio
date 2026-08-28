export interface ProjectSection {
  title: string;
  items: string[];
}

export interface ProjectChallenge {
  challenge: string;
  approach: string;
}

export interface ProjectStackItem {
  name: string;
  role: string;
}

export interface ProjectStackSection {
  title: string;
  items: ProjectStackItem[];
}

export interface Project {
  id: string;
  name: string;
  slug: string;
  category: string;
  summary: string;
  overview: string;
  technologies: string[];
  functionality: string[];
  sections: ProjectSection[];
  type: "personal" | "team";
  engineeringHighlights: string[];
  architecture?: ProjectSection[];
  deepDive?: ProjectSection[];
  challenges?: ProjectChallenge[];
  stack?: ProjectStackSection[];
  aiDetails?: ProjectSection;
  contribution?: string;
  githubUrl?: string;
  liveUrl?: string;
  featured: boolean;
}
