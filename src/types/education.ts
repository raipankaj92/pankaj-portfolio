export interface Education {
  id: string;
  institution: string;
  credential: string;
  fieldOfStudy: string;
  startDate?: string;
  endDate?: string | null;
}
