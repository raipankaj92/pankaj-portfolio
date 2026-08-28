import type { ProjectSection } from "@/types/project";

export function ProjectArchitecture({ sections }: { sections: ProjectSection[] }) {
  return <div className="architecture-groups">{sections.map((section) => <section className="architecture-group" key={section.title}><h3>{section.title}</h3><ol>{section.items.map((item, index) => item === "↓" ? <li aria-hidden="true" className="architecture-arrow" key={`${section.title}-${index}`}>↓</li> : <li className="architecture-node" key={`${section.title}-${index}`}>{item}</li>)}</ol></section>)}</div>;
}
