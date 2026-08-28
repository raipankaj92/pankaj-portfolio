import type { Skill } from "@/types";

const skillGroup = (category: string, names: string[]): Skill[] => names.map((name) => ({ id: `${category}-${name}`.toLowerCase().replaceAll(" ", "-").replaceAll("/", "-"), name, category, proficiency: "working" }));

export const skills: Skill[] = [
  ...skillGroup("Software Engineering", ["Data Structures & Algorithms", "REST APIs", "Authentication", "Authorization", "RBAC", "Backend Systems", "Databases"]),
  ...skillGroup("Frontend", ["React", "Next.js", "TypeScript", "JavaScript", "Tailwind CSS", "Redux Toolkit", "React Hooks"]),
  ...skillGroup("Backend", ["Node.js", "Express.js", "FastAPI", "REST APIs", "JWT"]),
  ...skillGroup("Databases", ["PostgreSQL", "MongoDB", "MySQL", "SQL"]),
  ...skillGroup("AI / GenAI", ["Gemini", "RAG", "Tool Calling", "Generative AI"]),
  ...skillGroup("PWA / Real-Time Web", ["Progressive Web Apps", "Service Workers", "Server-Sent Events", "Web Push Notifications"]),
  ...skillGroup("Tools", ["Git", "GitHub", "Docker", "Vite"]),
];
