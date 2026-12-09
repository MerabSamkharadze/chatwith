/**
 * A web stream of the events an async generator produces. The generator starts
 * at once and is told through its signal when the reader goes away, so that it
 * can stop work nobody will see. `onEnd` runs once, however the stream ends.
 */
export function eventStream<Event>(
  produce: (signal: AbortSignal) => AsyncGenerator<Event>,
  onEnd: () => void,
): ReadableStream<Event> {
  const readerLeft = new AbortController();
  return new ReadableStream<Event>({
    async start(controller) {
      try {
        for await (const event of produce(readerLeft.signal)) {
          if (readerLeft.signal.aborted) return;
          controller.enqueue(event);
        }
        if (!readerLeft.signal.aborted) controller.close();
      } finally {
        onEnd();
      }
    },
    cancel() {
      readerLeft.abort();
    },
  });
}
