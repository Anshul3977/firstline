export function patterns(name: string, domain: string) {
  const [first, ...rest] = name.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().match(/[a-z]+/g) ?? [];
  const last = rest.at(-1);
  if (!first) return [];
  const locals = last ? [first, `${first}.${last}`, `${first[0]}.${last}`, `${first}${last}`, `${first[0]}${last}`] : [first];
  return [...new Set(locals)].map(local => `${local}@${domain}`);
}
const validEmail = (value: string) => /^[^\s@,;<>]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(value);
export function delivery(env: Record<string, string | undefined>) {
  const configured = (env.TEST_RECIPIENT ?? "").trim();
  if (configured && !validEmail(configured)) throw new Error("Set a single valid TEST_RECIPIENT.");
  if (env.SEND_MODE !== "smtp") return { mode: "dry-run", to: configured || "demo@example.invalid" } as const;
  if (!configured || configured.toLowerCase() !== env.SMTP_USER?.trim().toLowerCase()) {
    throw new Error("SMTP requires TEST_RECIPIENT to equal the authenticated SMTP_USER.");
  }
  if (!env.TEST_SEND_TOKEN || !env.SMTP_HOST || !env.SMTP_PASS) throw new Error("SMTP requires a test token, host and password.");
  return { mode: "smtp", to: configured } as const;
}
