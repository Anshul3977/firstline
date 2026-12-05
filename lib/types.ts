export type Facts = { name: string; college: string[]; companies: string[]; skills: string[]; interests: string[]; city: string; roles: string[] };
export type Founder = { name: string; role: string; college: string[]; companies: string[]; source: string };
export type Startup = { id: string; name: string; website: string; sector: string; city: string; stage: string; description: string; why: string; topics: string[]; hiring?: string; locationSource?: string; fundingStage?: string; funding?: string; fundingSource?: string; source: string; founders: Founder[] };
export type Signal = { label: string; points: number; values: string[]; source: string; line?: string };
export type Match = { id: string; company: Startup; person: Founder; score: number; signals: Signal[] };
export type Draft = { subject: string; body: string; evidence: Signal[] };
export const statuses = ["Drafted", "Sent-test", "Opened", "Replied", "Follow-up due", "Closed"] as const;
export type Record = { id: string; person: string; company: string; draft: Draft; status: typeof statuses[number]; follow: string; sentAt?: string; mode?: string };
