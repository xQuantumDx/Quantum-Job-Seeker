export const profile = {
  location: "Hannover, Germany",
  roles: [
    "AI Engineer",
    "AI Developer",
    "LLM Engineer",
    "MLOps Engineer",
    "AI Platform Engineer",
    "Full Stack Developer",
    "React Developer",
    "TypeScript Developer",
    "Next.js Developer",
    "Junior Software Engineer",
  ],
  locations: ["Hannover", "Niedersachsen", "Germany Remote", "Hybrid Germany"],
  technologies: [
    "TypeScript",
    "React",
    "Next.js",
    "OpenAI",
    "Anthropic",
    "OpenRouter",
    "Docker",
    "PostgreSQL",
    "GitHub",
    "AI Agents",
    "RAG",
    "LLMs",
    "Python",
    "Node.js",
  ],
};
export const boards = [
  "LinkedIn",
  "StepStone",
  "Indeed",
  "Bundesagentur für Arbeit",
  "Heise Jobs",
];
export const statuses = [
  "New",
  "Ignored",
  "Applied",
  "Interview",
  "Offer",
  "Rejected",
] as const;
export function day(date: Date) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(
    date,
  );
}
export type Listing = {
  id: string;
  title: string;
  company: string;
  salary: string | null;
  annualEur: number | null;
  location: string;
  url: string;
  posted: string | null;
  description: string;
  source: string;
  createdAt: string;
  score: number | null;
  missing: string[];
  reasons: string[];
  keywords: string[];
  skills: string[];
  saved: boolean;
  status: string;
  sentAt: string | null;
};
export type Data = {
  demo: boolean;
  jobs: Listing[];
  last: string | null;
  result: string;
  sources: { name: string; status: string }[];
};
