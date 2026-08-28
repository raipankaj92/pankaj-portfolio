import { projects } from "@/data/projects";
import type { Project } from "@/types";

export const getProjectBySlug = (slug: string) => projects.find((project) => project.slug === slug);

export function getProjectNavigation(project: Project) {
  const index = projects.findIndex((item) => item.slug === project.slug);
  return { previous: index > 0 ? projects[index - 1] : undefined, next: index < projects.length - 1 ? projects[index + 1] : undefined };
}

export function getEngineeringDecisions(project: Project) {
  return project.deepDive?.find((section) => section.title === "ENGINEERING DECISIONS")?.items ?? [];
}

export function getVisibleProjectSections(project: Project) {
  return {
    stack: Boolean(project.stack?.length || project.technologies.length),
    contribution: Boolean(project.contribution),
    architecture: Boolean(project.architecture?.length),
    engineeringDecisions: Boolean(getEngineeringDecisions(project).length),
    challenges: Boolean(project.challenges?.length),
    links: Boolean(project.githubUrl || project.liveUrl),
  };
}
