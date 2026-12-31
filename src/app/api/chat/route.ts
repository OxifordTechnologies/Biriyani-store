import { NextResponse } from "next/server";
import { z } from "zod";
import {
  buildStoreSystemPrompt,
  generateChankBotReply,
  type BotContext,
} from "@/lib/chank-bot";
import { getClientIp } from "@/lib/rate-limit";
import { getPublicMenu, getPublicSettings } from "@/lib/settings";

const chatSchema = z.object({
  message: z.string().trim().min(1).max(600),
  lang: z.enum(["en", "ml"]).optional(),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(600),
      }),
    )
    .max(8)
    .optional(),
});

// Lightweight in-memory sliding-window limiter: 30 messages / 60s per IP
const WINDOW_MS = 60 * 1000;
const MAX_REQUESTS = 30;
const ipHits = new Map<string, number[]>();

function allowChatRequest(ip: string): boolean {
  const now = Date.now();
  const prev = ipHits.get(ip) ?? [];
  const recent = prev.filter((ts) => now - ts < WINDOW_MS);
  if (recent.length >= MAX_REQUESTS) {
    ipHits.set(ip, recent);
    return false;
  }
  recent.push(now);
  ipHits.set(ip, recent);
  // Prevent unbounded growth on long-lived servers
  if (ipHits.size > 2000) {
    const oldestKey = ipHits.keys().next().value;
    if (oldestKey) ipHits.delete(oldestKey);
  }
  return true;
}

async function tryOptionalLlmReply(
  message: string,
  ctx: BotContext,
  history: { role: "user" | "assistant"; content: string }[] = [],
): Promise<string | null> {
  const systemPrompt = buildStoreSystemPrompt(ctx);

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(6000),
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [
              ...history.map((h) => ({
                role: h.role === "assistant" ? "model" : "user",
                parts: [{ text: h.content }],
              })),
              { role: "user", parts: [{ text: message }] },
            ],
            generationConfig: { maxOutputTokens: 260, temperature: 0.4 },
          }),
        },
      );
      if (res.ok) {
        const data = (await res.json()) as {
          candidates?: { content?: { parts?: { text?: string }[] } }[];
        };
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (text) return text;
      }
    } catch {
      // Fall back cleanly to grounded local engine
    }
  }

  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  if (openaiKey) {
    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiKey}`,
        },
        signal: AbortSignal.timeout(6000),
        body: JSON.stringify({
          model: "gpt-4o-mini",
          temperature: 0.4,
          max_tokens: 260,
          messages: [
            { role: "system", content: systemPrompt },
            ...history.map((h) => ({ role: h.role, content: h.content })),
            { role: "user", content: message },
          ],
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          choices?: { message?: { content?: string } }[];
        };
        const text = data.choices?.[0]?.message?.content?.trim();
        if (text) return text;
      }
    } catch {
      // Fall back cleanly to grounded local engine
    }
  }

  return null;
}

export async function POST(req: Request) {
  const ip = getClientIp(req);
  if (!allowChatRequest(ip)) {
    return NextResponse.json(
      { error: "Too many messages. Please wait a moment and try again." },
      { status: 429 },
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = chatSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please enter a valid message." },
      { status: 400 },
    );
  }

  const { message, lang, history } = parsed.data;
  const [settings, menu] = await Promise.all([
    getPublicSettings(),
    getPublicMenu(),
  ]);
  const orderingOpen = !settings.maintenanceMode && !settings.orderingPaused;
  const ctx: BotContext = { settings, menu, orderingOpen };

  const localResult = generateChankBotReply(message, ctx, lang);
  const llmText = await tryOptionalLlmReply(message, ctx, history);

  return NextResponse.json(
    llmText ? { ...localResult, reply: llmText } : localResult,
  );
}
