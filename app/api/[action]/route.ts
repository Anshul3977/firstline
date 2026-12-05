import { Resolver } from "node:dns/promises";
import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import database from "../../../data/startups.json";
import { extract, normalizeFacts, rank } from "../../../lib/core";
import { delivery, patterns } from "../../../lib/mail";
import { refineDraft, refineExtraction } from "../../../lib/model";

export const runtime = "nodejs";
export const maxDuration = 20;
const respond = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
const error = (message: string, status = 400) => respond({ error: message }, status);
const cap = 4_000_000;

export async function POST(request: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  if (Number(request.headers.get("content-length")) > cap) return error("Use a PDF under 3.8 MB or paste the text.", 413);
  try {
    if (action === "parse") {
      const form = await request.formData();
      const file = form.get("file");
      let text = String(form.get("text") ?? "").trim();
      if (file instanceof File && file.size) {
        if (file.size > 3_800_000) return error("Use a PDF under 3.8 MB or paste the text.", 413);
        const bytes = new Uint8Array(await file.arrayBuffer());
        if (new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-") return error("Choose a PDF file or paste the CV text.");
        const { getResolvedPDFJS } = await import("unpdf");
        const { getDocument, VerbosityLevel } = await getResolvedPDFJS();
        const loadingTask = getDocument({ data: bytes, useSystemFonts: true, verbosity: VerbosityLevel.ERRORS });
        try {
          const pdf = await loadingTask.promise;
          const pages: string[] = [];
          for (let number = 1; number <= Math.min(12, pdf.numPages); number++) {
            const page = await pdf.getPage(number);
            const { items } = await page.getTextContent();
            pages.push(items.map(item => "str" in item ? item.str + (item.hasEOL ? "\n" : "") : "").join(""));
          }
          text = pages.join("\n").trim();
          if (!text) return error("This PDF has no selectable text. Paste the CV text instead.", 422);
        } catch { return error("This PDF could not be read. Paste the CV text instead.", 422); }
        finally { await loadingTask.destroy(); }
      }
      text = text.slice(0, 30_000);
      const answers = Object.fromEntries(["name", "city", "college", "interests", "roles"].map(key => [key, String(form.get(key) ?? "").trim().slice(0, 800)]));
      if (!text && !Object.values(answers).some(Boolean)) return error("Add CV text, upload a PDF, or fill in your background.");
      return respond({ facts: await refineExtraction(text, extract(text, answers)) });
    }

    const body = await request.json();
    if (!body || typeof body !== "object") return error("Provide a JSON object.");
    const facts = normalizeFacts(body.facts);
    if (action === "rank") return respond({ matches: rank(facts, database) });
    if (action === "generate" || action === "mx") {
      const match = rank(facts, database).find(item => item.id === body.id);
      if (!match) return error("Founder profile could not be found.", 404);
      if (action === "generate") return respond({ draft: await refineDraft(facts, match) });
      const domain = new URL(match.company.website).hostname.replace(/^www\./, "");
      let mx: "present" | "missing" | "unknown";
      try {
        const records = await new Resolver({ timeout: 3000, tries: 1 }).resolveMx(domain);
        mx = records.some(record => record.exchange.replace(/\.$/, "")) ? "present" : "missing";
      } catch (cause) {
        const code = (cause as NodeJS.ErrnoException).code;
        mx = code === "ENODATA" || code === "ENOTFOUND" ? "missing" : "unknown";
      }
      return respond({ domain, mx, candidates: patterns(match.person.name, domain), detail: { present: "Mail exchanger found", missing: "No usable MX record found", unknown: "DNS lookup inconclusive" }[mx], status: "Unverified" });
    }
    if (action === "test-send") {
      if (typeof body.subject !== "string" || !body.subject.trim() || body.subject.length > 250 || /[\r\n]/.test(body.subject) ||
          typeof body.body !== "string" || !body.body.trim() || body.body.length > 10_000) return error("Enter a subject and a message within the length limits.");
      let target;
      try { target = delivery(process.env); }
      catch (cause) { return error((cause as Error).message, 503); }
      if (target.mode === "smtp") {
        const token = Buffer.from(typeof body.token === "string" ? body.token : "");
        const expected = Buffer.from(process.env.TEST_SEND_TOKEN!);
        if (token.length !== expected.length || !timingSafeEqual(token, expected)) return error("The SMTP test token is required.", 403);
        const port = Number(process.env.SMTP_PORT || 465);
        const { default: nodemailer } = await import("nodemailer");
        const transport = nodemailer.createTransport({
          host: process.env.SMTP_HOST, port, secure: port === 465, requireTLS: true,
          auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
          connectionTimeout: 7000, socketTimeout: 10000, greetingTimeout: 5000,
        });
        try {
          await transport.sendMail({ from: target.to, to: target.to, envelope: { from: target.to, to: [target.to] }, subject: body.subject, text: body.body });
        } catch { return error("SMTP delivery failed. Check the configured test mailbox and SMTP settings.", 502); }
        finally { transport.close(); }
      }
      return respond({ status: "sent (test)", mode: target.mode, at: new Date().toISOString() });
    }
    return error("Unknown endpoint.", 404);
  } catch (cause) {
    // Error messages and custom properties can contain excerpts from the request.
    const failure = cause instanceof Error ? cause as NodeJS.ErrnoException : undefined;
    const underlying = failure?.cause instanceof Error ? failure.cause as NodeJS.ErrnoException : undefined;
    console.error("API request failed", {
      name: failure?.name,
      code: underlying?.code ?? failure?.code,
      stack: failure?.stack?.slice(Error.prototype.toString.call(failure).length),
    });
    return error("The request could not be processed. Check the input and try again.");
  }
}
