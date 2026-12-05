import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "../app/api/[action]/route";

vi.mock("server-only", () => ({}));
afterEach(() => vi.unstubAllEnvs());

function makePdf(pageTexts: string[]) {
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Count ${pageTexts.length} /Kids [${pageTexts.map((_, index) => `${4 + index * 2} 0 R`).join(" ")}] >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  for (const text of pageTexts) {
    const stream = text ? `BT /F1 12 Tf 36 700 Td (${text}) Tj ET\n` : "";
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${objects.length + 2} 0 R >>`,
      `<< /Length ${stream.length} >>\nstream\n${stream}endstream`,
    );
  }
  let pdf = "%PDF-1.4\n";
  const offsets = objects.map((object, index) => {
    const offset = pdf.length;
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return offset.toString().padStart(10, "0") + " 00000 n \n";
  });
  return pdf + `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.join("")}` +
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${pdf.length}\n%%EOF\n`;
}

function upload(pdf: string) {
  vi.stubEnv("LLM_PROVIDER", "");
  const form = new FormData();
  form.set("file", new File([pdf], "cv.pdf", { type: "application/pdf" }));
  return POST(new Request("http://localhost/api/parse", { method: "POST", body: form }), {
    params: Promise.resolve({ action: "parse" }),
  });
}

describe("PDF upload", () => {
  it("extracts selectable text through page 12 and ignores page 13", async () => {
    const response = await upload(makePdf([...Array<string>(11).fill(""), "Name: Mira Deshmukh", "City: Bengaluru"]));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ facts: { name: "Mira Deshmukh", city: "" } });
  });

  it("reports a PDF with no selectable text", async () => {
    const response = await upload(makePdf([""]));
    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: "This PDF has no selectable text. Paste the CV text instead." });
  });

  it("reports an unreadable PDF", async () => {
    const response = await upload("%PDF-1.4\n%%EOF\n");
    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: "This PDF could not be read. Paste the CV text instead." });
  });
});
