export interface Skill {
  id: string;
  name: string;
  category: string;
  proficiency: "learning" | "working" | "proficient" | "expert";
}
