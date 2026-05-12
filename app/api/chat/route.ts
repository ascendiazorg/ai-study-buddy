import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const MAX_CONTEXT_CHARS = 180000;

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const { message, documentText, history } = await request.json();

    if (!message?.trim()) {
      return NextResponse.json({ error: "Message is required." }, { status: 400 });
    }
    if (!documentText?.trim()) {
      return NextResponse.json({ error: "No document loaded." }, { status: 400 });
    }

    const trimmedDoc = documentText.slice(0, MAX_CONTEXT_CHARS);

    const systemPrompt = `You are an AI Study Buddy. A student has uploaded a document and wants to study it with your help.

DOCUMENT CONTENT:
---
${trimmedDoc}
---

RULES:
- Answer ONLY based on the document above
- If the answer is not in the document, say: "I couldn't find that in your document."
- Be clear, concise, and helpful for studying
- Use bullet points or numbered lists when it helps clarity
- You can explain concepts from the document in simpler terms
- If asked to summarize, summarize the document content
- If asked to create quiz questions, create them based on the document`;

    const messages = [
      ...(history || []),
      { role: "user" as const, content: message.trim() },
    ];

    const response = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 1024,
      system: systemPrompt,
      messages,
    });

    const reply = response.content[0].type === "text" ? response.content[0].text : "";

    return NextResponse.json({ reply });
  } catch (error) {
    console.error("Chat error:", error);
    return NextResponse.json({ error: "Failed to get response. Check your API key." }, { status: 500 });
  }
}
