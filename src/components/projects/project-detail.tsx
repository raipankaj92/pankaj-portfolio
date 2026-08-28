import Link from "next/link";
import type { Project } from "@/types";
import { getEngineeringDecisions, getProjectNavigation, getVisibleProjectSections } from "@/features/projects/project-utils";
import { ProjectArchitecture } from "./project-architecture";

const Section = ({ id, title, children }: { id: string; title: string; children: React.ReactNode }) => <section aria-labelledby={id} className="case-study-section"><div className="section-label">CASE STUDY / {title}</div><h2 id={id}>{title}</h2>{children}</section>;

export function ProjectDetail({ project }: { project: Project }) {
  const visible = getVisibleProjectSections(project);
  const decisions = getEngineeringDecisions(project);
  const { previous, next } = getProjectNavigation(project);
  return <main className="project-page"><nav aria-label="Project navigation" className="project-nav"><Link href="/projects">← Back to projects</Link><Link href="/">Back to terminal</Link></nav>
    <article>
      <header className="project-hero"><p className="eyebrow">{project.type === "team" ? "TEAM PROJECT / CASE STUDY" : "ENGINEERING PROJECT / CASE STUDY"}</p><h1>{project.name}</h1><p className="project-hero-category">{project.category}</p><p className="project-hero-overview">{project.overview}</p><div className="project-tech-list">{project.technologies.map((technology) => <span key={technology}>{technology}</span>)}</div>{visible.links && <div className="hero-links">{project.githubUrl && <a href={project.githubUrl} rel="noreferrer" target="_blank">View verified GitHub ↗</a>}{project.liveUrl && <a href={project.liveUrl} rel="noreferrer" target="_blank">View live demo ↗</a>}</div>}</header>
      <div className="case-study-content">
        <Section id="overview" title="Overview"><p>{project.overview}</p></Section>
        {visible.stack && <Section id="tech-stack" title="Tech stack">{project.stack?.length ? <div className="stack-groups">{project.stack.map((group) => <div key={group.title}><h3>{group.title}</h3><ul>{group.items.map((item) => <li key={item.name}><strong>{item.name}</strong><span>{item.role}</span></li>)}</ul></div>)}</div> : <div className="project-tech-list">{project.technologies.map((technology) => <span key={technology}>{technology}</span>)}</div>}</Section>}
        <Section id="key-features" title="Key features"><ul className="feature-list">{project.functionality.map((feature) => <li key={feature}>{feature}</li>)}</ul></Section>
        {visible.contribution && <Section id="contribution" title="Contribution"><div className="contribution-note"><p className="section-label">TEAM PROJECT</p><p><strong>Pankaj&apos;s contribution:</strong> {project.contribution}</p></div></Section>}
        {visible.architecture && <Section id="architecture" title="Architecture"><ProjectArchitecture sections={project.architecture!} /></Section>}
        {visible.engineeringDecisions && <Section id="engineering-decisions" title="Engineering decisions"><ul className="feature-list">{decisions.map((decision) => <li key={decision}>{decision}</li>)}</ul></Section>}
        {visible.challenges && <Section id="challenges" title="Challenges / solutions"><div className="challenge-list">{project.challenges!.map((challenge, index) => <div className="challenge-card" key={challenge.challenge}><p className="section-label">CHALLENGE {String(index + 1).padStart(2, "0")}</p><h3>{challenge.challenge}</h3><span aria-hidden="true">↓</span><p><strong>Solution:</strong> {challenge.approach}</p></div>)}</div></Section>}
        {visible.links && <Section id="links" title="Links"><div className="case-links">{project.githubUrl && <a href={project.githubUrl} rel="noreferrer" target="_blank">GitHub repository for {project.name} ↗</a>}{project.liveUrl && <a href={project.liveUrl} rel="noreferrer" target="_blank">Live demo for {project.name} ↗</a>}</div></Section>}
      </div>
    </article>
    <nav aria-label="Adjacent projects" className="project-pagination">{previous ? <Link href={`/projects/${previous.slug}`}>← <span>Previous</span>{previous.name}</Link> : <span />}{next ? <Link href={`/projects/${next.slug}`}><span>Next</span>{next.name} →</Link> : <span />}</nav>
  </main>;
}
