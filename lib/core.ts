import type { Draft, Facts, Match, Signal, Startup } from "./types";

export const emptyFacts: Facts = { name: "", college: [], companies: [], skills: [], interests: [], city: "", roles: [] };
export const sample = {
  text: "Mira Deshmukh\nBengaluru\nEducation: BITS Pilani, B.E. Computer Science, 2026\nExperience: Backend Intern at HackerRank\nSkills: Python, PostgreSQL, Docker, machine learning, APIs\nProjects: Built an API for speech transcription with a small evaluation dataset.",
  name: "Mira Deshmukh", city: "Bengaluru", college: "BITS Pilani", interests: "developer tools, voice AI, open source", roles: "Backend engineering, ML engineering"
};

export const split = (value: string) => [...new Set(value.split(/[,;\n]/).map(x => x.trim()).filter(Boolean))].slice(0, 30);
const clean = (x: unknown) => typeof x === "string" ? x.replace(/[\r\n]+/g, " ").trim().slice(0, 120) : "";
export function normalizeFacts(input: unknown): Facts {
  const values = (input && typeof input === "object" ? input : {}) as Partial<Facts>;
  const list = (value: unknown) => Array.isArray(value) ? [...new Set(value.map(clean).filter(Boolean))].slice(0, 30) : [];
  return { name: clean(values.name), city: clean(values.city), college: list(values.college), companies: list(values.companies), skills: list(values.skills), interests: list(values.interests), roles: list(values.roles) };
}

const dictionary = {
  college: ["BITS Pilani", "IIT Bombay", "IIT Delhi", "IIT Kanpur", "IIT Kharagpur", "IIT Madras", "IIT Roorkee", "IIIT Hyderabad", "NIT Trichy", "COEP", "VIT", "Delhi University", "Stanford University", "Columbia University"],
  skills: ["Python", "Java", "JavaScript", "TypeScript", "SQL", "PostgreSQL", "Docker", "Kubernetes", "AWS", "FastAPI", "Node.js", "React", "machine learning", "data science", "NLP", "computer vision", "APIs", "distributed systems", "LLMs", "speech recognition", "data pipelines", "Go", "Rust", "C++"],
  cities: ["Bengaluru", "Bangalore", "Mumbai", "New Delhi", "Delhi", "Gurugram", "Gurgaon", "Noida", "Hyderabad", "Pune", "Chennai", "Surat", "Ahmedabad", "Nagpur", "Kolkata"],
};
const escape = (x: string) => x.replace(/[.*+?^$${}()|[\]\\]/g, "\\$&");
export const present = (text: string, term: string) => new RegExp("(?<![\\p{L}\\p{N}])" + escape(term) + "(?![\\p{L}\\p{N}])", "iu").test(text);
const same = (x: string) => x.toLowerCase().trim().replace(/^bangalore$/, "bengaluru").replace(/^gurgaon$/, "gurugram").replace(/^new delhi$/, "delhi");
const merge = (...lists: string[][]) => [...new Map(lists.flat().map(value => [same(value), value])).values()];
export function extract(text: string, answers: Partial<typeof sample> = {}): Facts {
  const field = (label: string) => text.match(new RegExp("^\\s*(?:" + label + ")\\s*:\\s*([^\\r\\n]+)", "im"))?.[1] ?? "";
  const first = text.trim().split(/\r?\n/)[0];
  const college = field("college|university|institution");
  const companies = [...text.matchAll(/(?:intern(?:ship)?|engineer|developer|analyst|worked)\s+at\s+([^\n;,|]+?)(?=\s+\d{4}\b|[\n;,|]|$)/gi)].map(m => m[1].trim());
  return normalizeFacts({
    name: answers.name || field("name") || (/^[\p{Lu}][\p{L}.'’-]+(?:\s+[\p{Lu}][\p{L}.'’-]+){1,3}$/u.test(first) && !dictionary.cities.some(city => same(city) === same(first)) ? first : ""),
    city: answers.city || field("location|city|hometown") || dictionary.cities.find(x => text.split(/\r?\n/).some(line => same(line) === same(x))) || "",
    college: merge(split(answers.college || college), dictionary.college.filter(x => present(text, x))),
    companies: merge(split(field("companies|employers|past companies")), companies),
    skills: merge(split(field("skills|technical skills")), dictionary.skills.filter(x => present(text, x))),
    interests: merge(split(answers.interests || ""), split(field("interests|hobbies"))),
    roles: split(answers.roles || field("roles|roles wanted")),
  });
}

export const weights = { college: 40, company: 30, skills: 15, city: 8, interests: 5, hiring: 2 };
export function rank(facts: Facts, startups: Startup[]): Match[] {
  return startups.flatMap(company => company.founders.map((person, index) => {
    const signals: Signal[] = [];
    function add(label: string, points: number, values: string[], source: string, wording?: (v: string) => string) {
      if (values.length) signals.push({ label, points, values, source, line: wording?.(values[0]) });
    }
    const intersect = (left: string[], right: string[]) => left.filter(value => right.some(other => same(value) === same(other)));
    add("Shared college", weights.college, intersect(facts.college, person.college), person.source, x => `I studied at ${x} too, so I thought I’d reach out.`);
    add("Shared employer", weights.company, intersect(facts.companies, person.companies), person.source, x => `I spent some time at ${x} too and wanted to get in touch.`);
    add("Skill overlap", weights.skills, intersect(facts.skills, company.topics), company.source, x => `My background includes ${x}, so ${company.name}’s work in that area caught my eye.`);
    add("Same city", weights.city, intersect([facts.city], [company.city]), company.locationSource ?? company.source, x => `I have ties to ${x} and saw that ${company.name} is based there, so I thought I’d reach out.`);
    add("Shared topic", weights.interests, intersect(facts.interests, [...company.topics, company.sector]), company.source, x => `I’m interested in ${x}, which is what drew me to ${company.name}.`);
    add("Public jobs", weights.hiring, company.hiring ? ["Public job listing"] : [], company.hiring ?? company.source, () => `I saw ${company.name} has a jobs page and thought I’d reach out directly.`);
    return { id: `${company.id}:${index}`, company, person, signals, score: signals.reduce((sum, { points }) => sum + points, 0) };
  })).sort((a, b) => b.score - a.score || a.company.name.localeCompare(b.company.name) || a.person.name.localeCompare(b.person.name));
}

function draftParts(facts: Facts, match: Match) {
  const signals = match.signals.filter(signal => signal.line).sort((a, b) => b.points - a.points);
  const strongest = signals.find(signal => signal.label !== "Same city" && signal.label !== "Public jobs") ?? signals[0];
  const evidence = strongest ? [strongest] : [];
  const opening = strongest?.line ?? `I wanted to reach out and learn a bit about the team at ${match.company.name}.`;
  const subject = strongest?.label === "Shared college" ? "A quick hello" : `A question about ${match.company.name}`;
  const greeting = `Hi ${match.person.name.split(" ")[0]},`;
  const role = facts.roles[0]?.replace(/^[A-Z][a-z]+(?= engineering$)/, word => word.toLowerCase());
  const intro = role ? `I’m looking for opportunities in ${role}.` : "";
  const signoff = "Thanks," + (facts.name ? "\n" + facts.name : "");
  return { subject, greeting, opening, intro, signoff, evidence };
}

export function groundedDraft(facts: Facts, match: Match, choice?: unknown): Draft {
  const { subject, greeting, opening, intro, signoff, evidence } = draftParts(facts, match);
  const ask = choice === 1
    ? "Would you have 15 minutes to share what the team is working on and what you look for in someone joining? I’d be glad to hear over email if that’s easier."
    : "If you have 15 minutes sometime, I’d love to hear what your team is working on and what you look for in someone joining. Happy to keep it to email if that’s easier.";
  return { subject, body: [greeting, opening, [intro, ask].filter(Boolean).join(" "), signoff].join("\n\n"), evidence };
}
