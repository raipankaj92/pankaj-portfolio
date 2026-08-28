import type { Metadata } from "next";
import Link from "next/link";
import { ProjectCard } from "@/components/projects/project-card";
import { projects } from "@/data/projects";

export const metadata: Metadata = { title: "Projects | Pankaj", description: "Engineering case studies from Pankaj's portfolio." };

export default function ProjectsPage() {
  return <main className="project-page"><nav aria-label="Project explorer navigation" className="project-nav"><Link href="/">← Back to terminal</Link></nav><header className="projects-index-hero"><p className="eyebrow">PROJECT EXPLORER</p><h1>Engineering case studies.</h1><p>Explore the systems, engineering decisions, and verified project details behind Pankaj&apos;s portfolio work.</p></header><section aria-labelledby="all-projects" className="project-index"><div className="section-label">SELECT A PROJECT</div><h2 id="all-projects">Project index</h2><div className="project-grid">{projects.map((project, index) => <ProjectCard index={index} key={project.id} project={project} />)}</div></section></main>;
}
