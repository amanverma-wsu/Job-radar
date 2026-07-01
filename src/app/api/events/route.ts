import { events } from "@/lib/events";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Server-Sent Events. The dashboard opens `new EventSource("/api/events")`.
// We push two channels:
//   event: job    - a newly-detected posting
//   event: check  - a poll finished (used for the "Last check" chip)
export async function GET(req: Request) {
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      let closed = false;
      const write = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          closed = true;
        }
      };
      const send = (event: string, payload: unknown) => {
        write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
      };

      send("hello", { ts: Date.now() });

      const onJob = (payload: unknown) => send("job", payload);
      const onCheck = (payload: unknown) => send("check", payload);

      events.on("job", onJob);
      events.on("check", onCheck);

      const heartbeat = setInterval(() => write(`: hb ${Date.now()}\n\n`), 20_000);

      const cleanup = () => {
        if (closed) return;
        closed = true;
        events.off("job", onJob);
        events.off("check", onCheck);
        clearInterval(heartbeat);
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      };

      req.signal.addEventListener("abort", cleanup);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
