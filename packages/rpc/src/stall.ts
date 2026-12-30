/** The server sends a keepalive each 5 seconds, so two are absent. */
const STALL_MS = 11_000;

/**
 * `fetch` that ends an event stream when no byte arrives for 11 seconds. After a
 * laptop sleeps or a network changes, the browser can keep a dead stream open.
 */
export async function fetchWithStallCheck(request: Request, init: RequestInit): Promise<Response> {
  const response = await fetch(request, init);
  const isStream = response.headers.get("content-type")?.startsWith("text/event-stream");
  if (!isStream || !response.body) return response;

  let timer: ReturnType<typeof setTimeout> | undefined;
  const watch = (controller: TransformStreamDefaultController<Uint8Array>) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      controller.error(new Error("The stream is silent."));
    }, STALL_MS);
  };
  const body = response.body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      start: watch,
      transform(chunk, controller) {
        watch(controller);
        controller.enqueue(chunk);
      },
      flush() {
        clearTimeout(timer);
      },
    }),
  );
  return new Response(body, response);
}
