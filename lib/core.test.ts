import { describe, expect, it } from "vitest";
import data from "../data/startups.json";
import { emptyFacts, extract, groundedDraft, rank, sample, weights } from "./core";
import { delivery, patterns } from "./mail";

describe("fact extraction", () => {
  it("reads named facts from the fictional CV and answers", () => {
    const facts = extract(sample.text, sample);
    expect(facts).toMatchObject({ name: "Mira Deshmukh", city: "Bengaluru", college: ["BITS Pilani"], companies: ["HackerRank"] });
    expect(facts.skills).toEqual(expect.arrayContaining(["Python", "APIs", "machine learning"]));
    expect(facts.interests).toContain("open source");
  });
  it("preserves explicit unknown schools and avoids matching Java inside JavaScript", () => {
    const facts = extract("Name: Dev Shah\nCollege: Example Institute\nSkills: JavaScript, C++\nCompanies: Example Labs");
    expect(facts.college).toEqual(["Example Institute"]);
    expect(facts.skills).toEqual(["JavaScript", "C++"]);
    expect(facts.companies).toEqual(["Example Labs"]);
  });
});

describe("ranking and grounding", () => {
  const facts = extract(sample.text, sample);
  const matches = rank(facts, data);
  it("scores each source-backed signal once and orders strongest matches first", () => {
    expect(data.length).toBeGreaterThanOrEqual(30);
    expect(matches[0].person.name).toBe("Saksham Aggarwal");
    expect(matches[0].score).toBe(weights.college + weights.city + weights.hiring);
    const superApi = matches.find(match => match.company.id === "superapi")!;
    expect(superApi.score).toBe(weights.skills + weights.interests + weights.city);
    expect(superApi.signals.every(signal => signal.source.startsWith("https://"))).toBe(true);
  });
  it("rejects free-form model output and uses only matched facts", () => {
    const match = matches[0];
    const draft = groundedDraft(facts, match, { body: "We worked at Google", choice: 1 });
    expect(draft).toEqual(groundedDraft(facts, match));
    expect(draft.body).toContain("I studied at BITS Pilani too");
    expect(draft.body).not.toMatch(/Google|HackerRank|Bengaluru|hiring|guarantee/);
    expect(draft.evidence.map(signal => signal.label)).toEqual(["Shared college"]);
    const alternate = groundedDraft(facts, match, 1);
    expect(alternate.body).not.toEqual(draft.body);
    expect(alternate.body).toContain("I studied at BITS Pilani too");
    expect(alternate.evidence).toEqual(draft.evidence);
  });
  it.each([
    ["Shared employer", { companies: ["Example Labs"] }, "spent some time at Example Labs too"],
    ["Skill overlap", { skills: ["APIs"] }, "My background includes APIs"],
    ["Shared topic", { interests: ["developer tools"], city: "Bangalore" }, "I’m interested in developer tools"],
    ["Same city", { city: "Bangalore" }, "saw that Example is based there"],
    ["Public jobs", {}, "saw Example has a jobs page"],
  ])("writes a grounded %s hook and a low-pressure ask", (label, profile, hook) => {
    const startup = {
      ...data[0], name: "Example", city: "Bengaluru", topics: ["APIs", "developer tools"], hiring: "https://example.org/jobs",
      founders: [{ name: "Sam Rao", role: "Founder", college: [], companies: ["Example Labs"], source: "https://example.org/team" }],
    };
    const applicant = { ...emptyFacts, name: "Mira Deshmukh", roles: ["Backend engineering"], ...profile };
    const draft = groundedDraft(applicant, rank(applicant, [startup])[0]);
    expect(draft.body).toContain(hook);
    expect(draft.evidence.map(signal => signal.label)).toEqual([label]);
    expect(draft.body).toContain("Happy to keep it to email");
    expect(draft.body).toContain("opportunities in backend engineering");
    expect(draft.body).not.toMatch(/currently hiring|I live in|referred me/);
    expect(draft.body.split(/\s+/).length).toBeGreaterThanOrEqual(55);
    expect(draft.body.split(/\s+/).length).toBeLessThanOrEqual(100);
    expect(draft.subject).toBe("A question about Example");
  });
  it("uses a neutral introduction in the absence of overlap", () => {
    const match = rank(emptyFacts, data).find(row => row.score === 0)!;
    const draft = groundedDraft(emptyFacts, match);
    expect(draft.evidence).toEqual([]);
    expect(draft.body).not.toMatch(/both|worked|studied|hiring/);
  });
});

describe("email patterns and send safety", () => {
  it("builds unique patterns over normalized names", () => {
    expect(patterns("Ána Marie Rao", "example.org")).toEqual(["ana@example.org", "ana.rao@example.org", "a.rao@example.org", "anarao@example.org", "arao@example.org"]);
    expect(patterns("Ana", "example.org")).toEqual(["ana@example.org"]);
  });
  it("uses a non-deliverable default and permits only the authenticated test mailbox in SMTP", () => {
    expect(delivery({ SEND_MODE: "dry-run", to: "founder@example.org" })).toEqual({ mode: "dry-run", to: "demo@example.invalid" });
    const env = { SEND_MODE: "smtp", TEST_RECIPIENT: "self@example.org", SMTP_USER: "self@example.org", TEST_SEND_TOKEN: "token", SMTP_HOST: "localhost", SMTP_PASS: "example" };
    expect(delivery({ ...env, to: "other@example.org" })).toEqual({ mode: "smtp", to: "self@example.org" });
    expect(() => delivery({ ...env, TEST_RECIPIENT: "other@example.org" })).toThrow();
    expect(() => delivery({ ...env, TEST_RECIPIENT: "self@example.org,other@example.org" })).toThrow();
    expect(() => delivery({ ...env, TEST_SEND_TOKEN: "" })).toThrow();
  });
});

describe("startup directory", () => {
  it("keeps unique startup IDs and public sources without mailbox addresses", () => {
    expect(new Set(data.map(row => row.id)).size).toBe(data.length);
    for (const row of data) {
      expect([row.name, row.sector, row.city, row.stage, row.description, row.why].every(Boolean)).toBe(true);
      expect(new URL(row.website).protocol).toBe("https:");
      expect(new URL(row.source).protocol).toBe("https:");
      if (row.fundingStage) expect(new URL(row.fundingSource!).protocol).toBe("https:");
      expect(row.founders.length).toBeGreaterThan(0);
      expect(row.founders.every(person => person.name && person.role && person.source.startsWith("https://"))).toBe(true);
    }
    expect(JSON.stringify(data)).not.toMatch(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i);
  });
});
