import { answerAssistantRequest, streamAssistantRequest } from "@/features/assistant/rag/server";
import { validateAssistantRequest } from "@/features/assistant/rag/request";

export async function POST(request: Request) {
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Request body must be valid JSON." }, { status: 400 }); }
  const validated = validateAssistantRequest(body);
  if ("error" in validated) return Response.json(validated, { status: 400 });
  if (request.headers.get("accept")?.includes("application/json")) {
    try { return Response.json(await answerAssistantRequest(validated.query)); } catch { return Response.json({ error: "The assistant is temporarily unavailable." }, { status: 503 }); }
  }
  const encoder = new TextEncoder();
  const abortController = new AbortController();
  request.signal.addEventListener("abort", () => abortController.abort(), { once: true });
  const stream = new ReadableStream({
    async start(controller) {
      try {
        for await (const event of streamAssistantRequest(validated.query, abortController.signal)) controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      } catch { controller.enqueue(encoder.encode('data: {"type":"error"}\n\n')); }
      finally { controller.close(); }
    },
    cancel() { abortController.abort(); },
  });
  return new Response(stream, { headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no" } });
}
