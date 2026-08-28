import type { PortfolioData, PortfolioProject, PortfolioTools } from "./types";

const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const words = (value: string) => normalize(value).split(" ").filter(Boolean);

function projectMatchScore(project: PortfolioProject, query: string) {
  const normalizedQuery = normalize(query);
  const projectFields = [
    project.slug,
    project.name,
    project.summary,
    project.overview,
    project.category,
    ...project.technologies,
    ...project.functionality,
    ...project.engineeringHighlights,
    ...project.sections.flatMap((section) => [section.title, ...section.items]),
    ...(project.architecture?.flatMap((section) => [section.title, ...section.items]) ?? []),
    ...(project.deepDive?.flatMap((section) => [section.title, ...section.items]) ?? []),
    ...(project.challenges?.flatMap((challenge) => [challenge.challenge, challenge.approach]) ?? []),
    ...(project.contribution ? [project.contribution] : []),
  ];
  let highestScore = 0;

  for (const field of projectFields) {
    const fieldWords = words(field);
    for (let size = Math.min(3, fieldWords.length); size >= 2; size -= 1) {
      for (let index = 0; index <= fieldWords.length - size; index += 1) {
        const phrase = fieldWords.slice(index, index + size).join(" ");
        if (normalizedQuery.includes(phrase)) highestScore = Math.max(highestScore, size);
      }
    }
    if (fieldWords.length === 1 && fieldWords[0].length >= 3 && normalizedQuery.includes(fieldWords[0])) highestScore = Math.max(highestScore, 1);
  }

  return highestScore;
}

export function createPortfolioTools(data: PortfolioData): PortfolioTools {
  const getProject = (projectId: string) => data.projects.find((project) => project.slug === projectId.toLowerCase() || project.id === projectId.toLowerCase());
  const resolveProject = (query: string) => {
    const matches = data.projects.map((project) => ({ project, score: projectMatchScore(project, query) })).sort((first, second) => second.score - first.score);
    return matches[0]?.score ? matches[0].project : undefined;
  };

  return {
    getProfile: () => data.profile,
    getEducation: () => data.education,
    getExperience: () => data.experiences,
    getSkills: () => data.skills,
    getProjects: () => data.projects,
    getProject,
    getProjectArchitecture: (projectId) => getProject(projectId)?.architecture,
    getContact: () => data.contact,
    resolveProject,
  };
}
