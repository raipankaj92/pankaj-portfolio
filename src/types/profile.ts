export interface Profile {
  name: string;
  headline: string;
  location: string;
  summary: string;
  availability: "available" | "open-to-opportunities" | "unavailable";
}
