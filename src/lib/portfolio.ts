import { contact, education, experiences, profile, projects, skills } from "@/data";

/** Canonical content for future UI and non-UI consumers. */
export const portfolio = {
  profile,
  experiences,
  projects,
  skills,
  education,
  contact,
} as const;
