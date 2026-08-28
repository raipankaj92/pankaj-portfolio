import type { CommandContext, TerminalCommand } from "./types";
import { portfolio } from "@/lib/portfolio";
import { requestPortfolioAssistant } from "@/features/assistant/client";

const divider = "\u2500";
const mainCommands = ["help", "clear", "about", "skills", "experience", "projects", "architecture", "deepdive", "challenge", "stack", "links", "ask", "recruiter", "contact", "github", "resume"] as const;
const section = (title: string, items: string[]) => [title, ...items.map((item) => "- " + item)].join("\n");
const title = (label: string, projectName: string) => [label + " \u2014 " + projectName.toUpperCase(), divider.repeat(28), ""];
const findProject = (context: CommandContext, slug?: string) => context.portfolio.projects.find((project) => project.slug === slug?.toLowerCase());
const projectList = (context: CommandContext) => context.portfolio.projects.map((project) => project.slug).join("\n");
const unknownProject = (context: CommandContext, slug?: string) => ({ type: "error" as const, content: "Unknown project: " + (slug ?? "") + "\n\nAvailable projects:\n\n" + projectList(context) + "\n\nUse:\n\nprojects\n\nto see the project list." });
const primaryTechnologies = (technologies: readonly string[]) => technologies.slice(0, 4).join(", ") + (technologies.length > 4 ? ` +${technologies.length - 4}` : "");
const askUsage = "Usage:\n  ask <question>\n\nExamples:\n  ask what are your strongest AI projects?\n  ask what did you build at Sigmoid?\n  ask explain Wheelio";

function linksFor(project: typeof portfolio.projects[number]) {
  const links: string[] = [];
  if (project.githubUrl) links.push("GitHub", "\u2192 " + project.githubUrl);
  if (project.liveUrl) links.push("Live Demo", "\u2192 " + project.liveUrl);
  return links;
}

function architectureContent(project: typeof portfolio.projects[number]) {
  return project.architecture?.flatMap((group, index) => [group.title, ...group.items.map((item) => item === "\u2193" ? "  " + item : item), ...(index < project.architecture!.length - 1 ? [""] : [])]) ?? ["No verified architecture details are available."];
}

function stackContent(project: typeof portfolio.projects[number]) {
  return project.stack?.flatMap((group, index) => [group.title, ...group.items.map((item) => "- " + item.name + " \u2014 " + item.role), ...(index < project.stack!.length - 1 ? [""] : [])]) ?? ["No verified stack details are available."];
}

function recruiterExperienceContent(context: CommandContext) {
  return context.portfolio.experiences.flatMap((experience, index) => {
    const highlight = experience.highlights.find((item) => item.includes("Built the Delivery Agent Module")) ?? experience.highlights[0];
    return [
      experience.role + " \u2014 " + experience.company,
      ...(experience.location ? [experience.location] : []),
      ...(highlight ? ["- " + highlight] : []),
      ...(index < context.portfolio.experiences.length - 1 ? [""] : []),
    ];
  });
}

function recruiterSkillsContent(context: CommandContext) {
  const categories = [...new Set(context.portfolio.skills.map((skill) => skill.category))];
  return categories.flatMap((category, index) => [
    category.toUpperCase(),
    ...context.portfolio.skills.filter((skill) => skill.category === category && (skill.name !== "REST APIs" || category === "Backend")).map((skill) => "- " + skill.name),
    ...(index < categories.length - 1 ? [""] : []),
  ]);
}

function formatRecruiter(context: CommandContext) {
  const { education, profile, projects } = context.portfolio;
  const educationContent = education.flatMap((item, index) => [
    item.credential + " in " + item.fieldOfStudy,
    item.institution,
    ...(item.endDate ? [item.endDate] : []),
    ...(index < education.length - 1 ? [""] : []),
  ]);
  const projectContent = projects.flatMap((project, index) => [
    (String(index + 1).padStart(2, "0")) + ". " + project.name,
    "   " + project.overview,
    ...(index < projects.length - 1 ? [""] : []),
  ]);
  return {
    type: "output" as const,
    content: [
      "RECRUITER MODE",
      divider.repeat(28),
      "",
      profile.name.toUpperCase(),
      profile.headline,
      "",
      "SUMMARY",
      profile.summary,
      ...(educationContent.length ? ["", "EDUCATION", ...educationContent] : []),
      ...(context.portfolio.experiences.length ? ["", "EXPERIENCE", ...recruiterExperienceContent(context)] : []),
      ...(context.portfolio.skills.length ? ["", "CORE SKILLS", "", ...recruiterSkillsContent(context)] : []),
      ...(projects.length ? ["", "PROJECTS", "", ...projectContent] : []),
      "",
      "QUICK ACTIONS",
      "\u2192 projects",
      "\u2192 skills",
      "\u2192 experience",
      "\u2192 github",
      "\u2192 resume",
      "\u2192 contact",
    ].join("\n"),
  };
}

function formatProject(context: CommandContext, slug: string) {
  const project = findProject(context, slug);
  if (!project) return unknownProject(context, slug);
  const output = [project.name.toUpperCase(), divider.repeat(Math.min(project.name.length, 40)), "", "CATEGORY", project.category, "", "OVERVIEW", project.overview, "", "TECH STACK", ...stackContent(project), "", "KEY FEATURES", ...project.functionality.map((item) => "- " + item)];
  if (project.contribution) output.push("", "CONTRIBUTION", project.contribution);
  if (project.architecture?.length) output.push("", "ARCHITECTURE", ...architectureContent(project));
  const engineeringDecisions = project.deepDive?.find((group) => group.title === "ENGINEERING DECISIONS");
  if (engineeringDecisions) output.push("", "ENGINEERING DECISIONS", ...engineeringDecisions.items.map((item) => "- " + item));
  if (project.challenges?.length) output.push("", "CHALLENGES / SOLUTIONS", ...project.challenges.flatMap((item, index) => [(String(index + 1).padStart(2, "0")) + ". " + item.challenge, "   Solution: " + item.approach]));
  const links = linksFor(project);
  if (links.length) output.push("", "LINKS", ...links);
  output.push("", "Explore architecture:", "architecture " + project.slug);
  return { type: "output" as const, content: output.join("\n") };
}

function formatArchitecture(context: CommandContext, slug?: string) {
  const project = findProject(context, slug);
  if (!project) return unknownProject(context, slug);
  const output = title("ARCHITECTURE", project.name);
  output.push(...architectureContent(project));
  return { type: "output" as const, content: output.join("\n") };
}

function formatDeepDive(context: CommandContext, slug?: string) {
  const project = findProject(context, slug);
  if (!project) return unknownProject(context, slug);
  const output = title("DEEP DIVE", project.name);
  if (!project.deepDive?.length) output.push("No verified deep-dive details are available.");
  else output.push(...project.deepDive.flatMap((group, index) => [section(group.title, group.items), ...(index < project.deepDive!.length - 1 ? [""] : [])]));
  return { type: "output" as const, content: output.join("\n") };
}

function formatChallenges(context: CommandContext, slug?: string) {
  const project = findProject(context, slug);
  if (!project) return unknownProject(context, slug);
  const output = title("CHALLENGES", project.name);
  if (!project.challenges?.length) output.push("No verified challenge details are available.");
  else output.push(...project.challenges.flatMap((item, index) => [(String(index + 1).padStart(2, "0")) + ". " + item.challenge, "", "APPROACH", item.approach, ...(index < project.challenges!.length - 1 ? [""] : [])]));
  return { type: "output" as const, content: output.join("\n") };
}

function formatStack(context: CommandContext, slug?: string) {
  const project = findProject(context, slug);
  if (!project) return unknownProject(context, slug);
  const output = title("STACK", project.name);
  if (!project.stack?.length) output.push("No verified stack details are available.");
  else output.push(...project.stack.flatMap((group, index) => [group.title, ...group.items.flatMap((item) => [item.name, "  " + item.role]), ...(index < project.stack!.length - 1 ? [""] : [])]));
  return { type: "output" as const, content: output.join("\n") };
}

function formatLinks(context: CommandContext, slug?: string) {
  const project = findProject(context, slug);
  if (!project) return unknownProject(context, slug);
  const links = linksFor(project);
  return { type: "output" as const, content: [...title("LINKS", project.name), ...(links.length ? links : ["No verified public project links available."])].join("\n") };
}

const projectAliasCommands: readonly TerminalCommand[] = portfolio.projects.map((project) => ({ name: project.slug, description: "Open " + project.name + ".", execute: (context) => formatProject(context, project.slug) }));

export const commands: readonly TerminalCommand[] = [
  { name: "help", aliases: ["?"], description: "List available commands.", execute: (context) => ({ type: "output", content: ["AVAILABLE COMMANDS", "", ...mainCommands.map((name) => { const command = context.registry.find(name); return command ? command.name.padEnd(14) + command.description : name; }), "", "Natural-language questions are supported.", "Example: what is wheelio?"].join("\n") }) },
  { name: "clear", aliases: ["cls"], description: "Clear terminal output.", execute: () => ({ type: "clear" }) },
  { name: "about", description: "View profile information.", execute: (context) => { const education = context.portfolio.education[0]; return { type: "output", content: [context.portfolio.profile.name, context.portfolio.profile.headline, "", education ? education.credential + " in " + education.fieldOfStudy + "\n" + education.institution : "", "", context.portfolio.profile.summary].filter(Boolean).join("\n") }; } },
  { name: "skills", description: "View technical skills.", execute: (context) => { let category = ""; const output: string[] = []; context.portfolio.skills.forEach((skill) => { if (skill.category !== category) { if (output.length) output.push(""); output.push(skill.category.toUpperCase()); category = skill.category; } output.push("- " + skill.name); }); return { type: "output", content: output.join("\n") }; } },
  { name: "experience", description: "View work experience.", execute: (context) => ({ type: "output", content: context.portfolio.experiences.map((item, index) => [(String(index + 1).padStart(2, "0")) + "  " + item.company, "    " + item.role, ...(item.location ? ["    " + item.location] : []), ...item.highlights.map((highlight) => "    - " + highlight), ""].join("\n")).join("\n") }) },
  { name: "projects", description: "Explore projects.", execute: (context, args) => args[0] ? formatProject(context, args[0]) : ({ type: "output", content: ["PROJECTS", "", ...context.portfolio.projects.map((project, index) => [(String(index + 1).padStart(2, "0")) + "  " + project.name, "    " + project.overview, "    Tech: " + primaryTechnologies(project.technologies), "    Category: " + project.category, ""]).flat(), 'Type "projects <name>" to explore.'].join("\n") }) },
  { name: "architecture", description: "View project architecture.", execute: (context, args) => formatArchitecture(context, args[0]) },
  { name: "deepdive", description: "Explore project engineering details.", execute: (context, args) => formatDeepDive(context, args[0]) },
  { name: "challenge", description: "View project challenges and solutions.", execute: (context, args) => formatChallenges(context, args[0]) },
  { name: "stack", description: "View project technology stack.", execute: (context, args) => formatStack(context, args[0]) },
  { name: "links", description: "View project links.", execute: (context, args) => formatLinks(context, args[0]) },
  { name: "ask", description: "Optional assistant shortcut.", execute: async (context, args) => {
    const question = args.join(" ").trim();
    if (!question) return { type: "error", content: askUsage };
    return { type: "output", content: await requestPortfolioAssistant(question, context.portfolio) };
  } },
  { name: "recruiter", description: "View recruiter summary.", execute: (context) => formatRecruiter(context) },
  { name: "contact", description: "View contact details.", execute: (context) => ({ type: "output", content: "CONTACT\n\n  Email: " + context.portfolio.contact.email }) },
  { name: "github", description: "View verified GitHub links.", execute: (context) => { const projects = context.portfolio.projects.filter((project) => project.githubUrl); return { type: "output", content: ["VERIFIED GITHUB LINKS", divider.repeat(22), "", ...projects.flatMap((project, index) => [project.name, "\u2192 GitHub: " + project.githubUrl, ...(index < projects.length - 1 ? [""] : [])])].join("\n") }; } },
  { name: "resume", description: "View resume options.", execute: () => ({ type: "output", content: "Resume link will be available soon." }) },
  ...projectAliasCommands,
];
