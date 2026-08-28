import type { PortfolioData } from "../types";
import type { KnowledgeDocument } from "./types";

const document = (id: string, content: string, source: KnowledgeDocument["source"]): KnowledgeDocument => ({ id, content, source });
const projectSource = (type: KnowledgeDocument["source"]["type"], project: PortfolioData["projects"][number]) => ({ type, id: `${type}:${project.id}`, projectId: project.id, title: project.name });

export function buildPortfolioKnowledge(data: PortfolioData): KnowledgeDocument[] {
  const documents: KnowledgeDocument[] = [
    document("profile", ["PROFILE", data.profile.name, data.profile.headline, data.profile.summary].join("\n"), { type: "profile", id: "profile", title: data.profile.name }),
    document("contact", `CONTACT\nEmail: ${data.contact.email}`, { type: "contact", id: "contact", title: "Contact" }),
    ...data.education.map((item) => document(`education:${item.id}`, ["EDUCATION", item.credential, item.fieldOfStudy, item.institution, item.endDate].filter(Boolean).join("\n"), { type: "education", id: item.id, title: item.institution })),
    ...data.experiences.map((item) => document(`experience:${item.id}`, ["EXPERIENCE", item.role, item.company, item.location, ...item.highlights].filter(Boolean).join("\n"), { type: "experience", id: item.id, title: item.company })),
    ...[...new Set(data.skills.map((item) => item.category))].map((category) => document(`skills:${category}`, ["SKILLS", category, ...data.skills.filter((item) => item.category === category).map((item) => item.name)].join("\n"), { type: "skills", id: category, title: category })),
  ];
  for (const project of data.projects) {
    documents.push(document(`project:${project.id}`, ["PROJECT", project.name, project.category, project.summary, project.overview, "Technologies: " + project.technologies.join(", "), "Features: " + project.functionality.join(", "), ...(project.contribution ? ["Contribution: " + project.contribution] : [])].join("\n"), projectSource("project", project)));
    if (project.architecture?.length) documents.push(document(`architecture:${project.id}`, [project.name, ...project.architecture.flatMap((section) => [section.title, ...section.items])].join("\n"), projectSource("architecture", project)));
    if (project.challenges?.length) documents.push(document(`challenge:${project.id}`, [project.name, ...project.challenges.flatMap((challenge) => ["Challenge: " + challenge.challenge, "Approach: " + challenge.approach])].join("\n"), projectSource("challenge", project)));
    for (const section of project.deepDive?.filter((item) => item.title === "ENGINEERING DECISIONS") ?? []) documents.push(document(`engineering:${project.id}:${section.title.toLowerCase().replace(/\s+/g, "-")}`, [project.name, section.title, ...section.items].join("\n"), projectSource("engineering", project)));
    if (project.githubUrl) documents.push(document(`github:${project.id}`, `${project.name}\nGitHub: ${project.githubUrl}`, { ...projectSource("github", project), id: `github:${project.id}` }));
  }
  return documents;
}
