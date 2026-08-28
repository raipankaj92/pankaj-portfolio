import type { AssistantEngine, AssistantIntent, AssistantResponse, PortfolioProject, PortfolioTools } from "./types";

const divider = "\u2500";
const unsupportedContent = ["I don't have enough information in my portfolio data to answer that.", "", "You can try:", "", "- projects", "- skills", "- experience", "- architecture <project>"].join("\n");
const hasAny = (query: string, terms: string[]) => terms.some((term) => query.includes(term));
const conversationalPrefix = /^(what|who|where|when|how|why|which|tell me|explain|describe|give me|show me|can you explain|can you tell me)\b/;
const isProfileQuestion = (query: string) => /^(who is|what is|tell me about|describe)\s+(pankaj|you)\??$/.test(query.trim());
const ignoredKeywordTerms = new Set(["pankaj", "portfolio"]);

function normalize(value: string) { return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " "); }
function wordVariants(value: string) {
  const word = normalize(value);
  if (word.length < 4) return [word];
  if (word.endsWith("ies")) return [word, word.slice(0, -3) + "y"];
  if (word.endsWith("ship")) return [word, word.slice(0, -4)];
  return word.endsWith("s") ? [word, word.slice(0, -1)] : [word];
}
function queryTerms(query: string) { return normalize(query).split(" ").filter((term) => term.length >= 3 && !ignoredKeywordTerms.has(term)); }
function textMatchesTerms(text: string, terms: string[]) {
  if (!terms.length) return false;
  const searchableWords = new Set(normalize(text).split(" ").flatMap(wordVariants).filter(Boolean));
  return terms.every((term) => wordVariants(term).some((variant) => searchableWords.has(variant)));
}
function projectSearchText(project: PortfolioProject) {
  return [project.slug, project.name, project.category, project.summary, project.overview, ...project.technologies, ...project.functionality, ...project.engineeringHighlights, ...project.sections.flatMap((section) => [section.title, ...section.items]), ...(project.architecture?.flatMap((section) => [section.title, ...section.items]) ?? []), ...(project.deepDive?.flatMap((section) => [section.title, ...section.items]) ?? []), ...(project.challenges?.flatMap((challenge) => [challenge.challenge, challenge.approach]) ?? []), ...(project.contribution ? [project.contribution] : [])].join(" ");
}
function matchingProjects(query: string, tools: PortfolioTools) { const terms = queryTerms(query); return tools.getProjects().filter((project) => textMatchesTerms(projectSearchText(project), terms)); }
function experienceSearchText(experience: ReturnType<PortfolioTools["getExperience"]>[number]) { return [experience.company, experience.role, experience.location, ...experience.highlights].join(" "); }
function matchingExperiences(query: string, tools: PortfolioTools) { const terms = queryTerms(query); return tools.getExperience().filter((experience) => textMatchesTerms(experienceSearchText(experience), terms)); }
function architectureMatchesQuery(project: PortfolioProject, query: string) {
  const architectureText = project.architecture?.flatMap((section) => [section.title, ...section.items]).join(" ") ?? "";
  return textMatchesTerms(architectureText, queryTerms(query));
}
function projectForExperience(experience: ReturnType<PortfolioTools["getExperience"]>[number], tools: PortfolioTools) {
  return tools.getProjects().find((project) => experience.highlights.some((highlight) => highlight.includes(project.name)));
}

export function isNaturalLanguagePortfolioQuestion(input: string) { return conversationalPrefix.test(input.trim().toLowerCase()); }
export function isPortfolioAssistantInput(input: string, tools: PortfolioTools) {
  if (isNaturalLanguagePortfolioQuestion(input)) return true;
  const query = normalize(input);
  const terms = queryTerms(query);
  if (!terms.length) return false;
  if (tools.resolveProject(query) || matchingProjects(query, tools).length || matchingExperiences(query, tools).length) return true;
  const canonicalRecords = [tools.getProfile().name + " " + tools.getProfile().headline + " " + tools.getProfile().summary, ...tools.getSkills().map((skill) => skill.name + " " + skill.category), ...tools.getEducation().map((item) => item.institution + " " + item.credential + " " + item.fieldOfStudy), tools.getContact().email];
  return canonicalRecords.some((record) => textMatchesTerms(record, terms));
}

function detectIntent(query: string, project: PortfolioProject | undefined, experienceMatches: ReturnType<PortfolioTools["getExperience"]>, projectMatches: PortfolioProject[]): AssistantIntent {
  if (project && (hasAny(query, ["architecture", "system design", "application flow", "delivery agent flow", "rag flow", "notification system", "notification"]) || architectureMatchesQuery(project, query) || /^how does\b/.test(query))) return "architecture";
  if (hasAny(query, ["github", "repository", "repo"])) return "github";
  if (hasAny(query, ["contact", "email", "reach"])) return "contact";
  if (hasAny(query, ["education", "degree", "university", "college", "institute", "study"])) return "education";
  if (experienceMatches.length || hasAny(query, ["sigmoid", "sn bose", "experience", "work", "intern", "built at"])) return "experience";
  if (projectMatches.length > 1) return "projects";
  if (project) return "project-details";
  if (hasAny(query, ["skill", "technolog", "stack", "know"])) return "skills";
  if (hasAny(query, ["project", "ai project"])) return "projects";
  return isProfileQuestion(query) ? "profile" : "unsupported";
}
function withSources(intent: AssistantIntent, lines: string[], sources: string[]): AssistantResponse { return { intent, sources, content: ["AI ASSISTANT", divider.repeat(28), "", ...lines, ...(sources.length ? ["", "SOURCES", ...sources.map((source) => "→ " + source)] : [])].join("\n") }; }
function formatSkills(tools: PortfolioTools) { const categories = [...new Set(tools.getSkills().map((skill) => skill.category))]; return categories.flatMap((category, index) => [category.toUpperCase(), ...tools.getSkills().filter((skill) => skill.category === category).map((skill) => "- " + skill.name), ...(index < categories.length - 1 ? [""] : [])]); }
function formatProjectDetails(project: PortfolioProject) { return [project.name, project.overview, "", "TECHNOLOGIES", ...project.technologies.map((technology) => "- " + technology), "", "KEY FEATURES", ...project.functionality.map((feature) => "- " + feature), ...(project.contribution ? ["", "CONTRIBUTION", project.contribution] : [])]; }
function formatSimpleProjectDetails(project: PortfolioProject) { return [project.name, project.overview]; }
function formatArchitecture(project: PortfolioProject) { return !project.architecture?.length ? ["No verified architecture details are available for " + project.name + "."] : [project.name, "", ...project.architecture.flatMap((group, index) => [group.title, ...group.items.map((item) => item === "↓" ? "  " + item : item), ...(index < project.architecture!.length - 1 ? [""] : [])])]; }

export const deterministicAssistantEngine: AssistantEngine = {
  async answer(question, tools) {
    const query = normalize(question);
    const projectMatches = matchingProjects(query, tools);
    const project = tools.resolveProject(query) ?? projectMatches[0];
    const experienceMatches = matchingExperiences(query, tools);
    const intent = detectIntent(query, project, experienceMatches, projectMatches);
    if (intent === "profile") { const profile = tools.getProfile(); return withSources(intent, [profile.name, profile.headline, "", profile.summary], [profile.name]); }
    if (intent === "skills") return withSources(intent, ["TECHNICAL SKILLS", "", ...formatSkills(tools)], ["Skills"]);
    if (intent === "education") { const education = tools.getEducation(); return withSources(intent, education.flatMap((item, index) => [item.credential + " in " + item.fieldOfStudy, item.institution, ...(item.endDate ? [item.endDate] : []), ...(index < education.length - 1 ? [""] : [])]), education.map((item) => item.institution)); }
    if (intent === "experience") {
      const experiences = experienceMatches.length ? experienceMatches : tools.getExperience().filter((experience) => !query.includes("sigmoid") || experience.company.toLowerCase().includes("sigmoid"));
      const relevantExperiences = experiences.length ? experiences : tools.getExperience();
      const relevantProject = project && architectureMatchesQuery(project, query) ? project : projectForExperience(relevantExperiences[0], tools);
      const experienceContent = relevantExperiences.flatMap((experience, index) => [experience.role + " — " + experience.company, ...(experience.location ? [experience.location] : []), ...experience.highlights.map((highlight) => "- " + highlight), ...(index < relevantExperiences.length - 1 ? [""] : [])]);
      const projectContent = relevantProject ? ["", "PROJECT", relevantProject.name, "", "ARCHITECTURE", ...formatArchitecture(relevantProject).slice(2)] : [];
      return withSources(intent, [...experienceContent, ...projectContent], [...relevantExperiences.map((experience) => experience.company), ...(relevantProject ? [relevantProject.name] : [])]);
    }
    if (intent === "projects") { const aiOnly = query.includes("ai"); const projects = projectMatches.length > 1 ? projectMatches : tools.getProjects().filter((item) => !aiOnly || Boolean(item.aiDetails)); return withSources(intent, [aiOnly ? "AI-FOCUSED PROJECTS" : "PROJECTS", "", ...projects.flatMap((item, index) => [(String(index + 1).padStart(2, "0")) + ". " + item.name, "   " + item.overview, ...(item.aiDetails ? ["   " + item.aiDetails.items.join(", ")] : []), ...(index < projects.length - 1 ? [""] : [])])], projects.map((item) => item.name)); }
    if (intent === "project-details" && project) { const simpleExplanation = hasAny(query, ["simple", "simple words", "non technical", "non-technical", "recruiter"]); return withSources(intent, simpleExplanation ? formatSimpleProjectDetails(project) : formatProjectDetails(project), [project.name]); }
    if (intent === "architecture" && project) return withSources(intent, formatArchitecture(project), [project.name]);
    if (intent === "contact") return withSources(intent, ["CONTACT", "", "Email: " + tools.getContact().email], ["Contact"]);
    if (intent === "github") { const projects = tools.getProjects().filter((item) => item.githubUrl); return withSources(intent, ["VERIFIED GITHUB LINKS", "", ...projects.flatMap((item, index) => [item.name, "→ " + item.githubUrl, ...(index < projects.length - 1 ? [""] : [])])], projects.map((item) => item.name)); }
    return withSources("unsupported", unsupportedContent.split("\n"), []);
  },
};
