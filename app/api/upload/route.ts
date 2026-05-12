import { NextRequest, NextResponse } from "next/server";
import pdfParse from "pdf-parse";

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "No file provided." }, { status: 400 });
    }

    if (file.type !== "application/pdf") {
      return NextResponse.json({ error: "Only PDF files are supported." }, { status: 400 });
    }

    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json({ error: "File too large. Max 10MB." }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const parsed = await pdfParse(buffer);
    const text = parsed.text.trim();

    if (!text || text.length < 50) {
      return NextResponse.json({ error: "Could not extract text from this PDF. Make sure it's not a scanned image." }, { status: 422 });
    }

    return NextResponse.json({
      text,
      pages: parsed.numpages,
      filename: file.name,
      chars: text.length,
    });
  } catch {
    return NextResponse.json({ error: "Failed to parse PDF." }, { status: 500 });
  }
}
