import Link from "next/link";
import type { Project } from "@/types";

export function ProjectCard({ project, index }: { project: Project; index: number }) {
  return <article className="project-card">
    <div className="project-card-topline"><span>{project.type === "team" ? "TEAM PROJECT" : "PERSONAL PROJECT"}</span><span>{String(index + 1).padStart(2, "0")}</span></div>
    <h2><Link href={`/projects/${project.slug}`}>{project.name}</Link></h2>
    <p className="project-category">{project.category}</p>
    <p className="project-card-overview">{project.overview}</p>
    <div className="project-tech-list" aria-label={`${project.name} primary technologies`}>{project.technologies.slice(0, 4).map((technology) => <span key={technology}>{technology}</span>)}</div>
    <div className="project-card-footer"><Link className="project-text-link" href={`/projects/${project.slug}`}>Open case study <span aria-hidden="true">→</span></Link><div className="project-links">{project.githubUrl && <a href={project.githubUrl} rel="noreferrer" target="_blank">GitHub <span className="sr-only">for {project.name}</span>↗</a>}{project.liveUrl && <a href={project.liveUrl} rel="noreferrer" target="_blank">Live demo <span className="sr-only">for {project.name}</span>↗</a>}</div></div>
  </article>;
}
