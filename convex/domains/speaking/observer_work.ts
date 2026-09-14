export async function retryObserverOperation(
  operation: () => Promise<void>,
  attempts = 3,
) {
  let lastError: unknown;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      await operation();
      return;
    } catch (error) {
      lastError = error;
      if (attempt + 1 < attempts) {
        await new Promise((resolve) => setTimeout(resolve, 50 * 2 ** attempt));
      }
    }
  }
  throw lastError;
}

export function createObserverWorkQueue(onGap: (code: string) => void) {
  let work = Promise.resolve();
  return {
    enqueue(code: string, operation: () => Promise<void>) {
      work = work.then(async () => {
        try {
          await retryObserverOperation(operation);
        } catch {
          onGap(code);
        }
      });
    },
    async drain() {
      await work;
    },
  };
}

export async function persistTranscriptPrefix<T>(input: {
  pending: T[];
  maximumBatchSize: number;
  persist: (batch: T[]) => Promise<void>;
}) {
  const batch = input.pending.slice(0, input.maximumBatchSize);
  if (!batch.length) return 0;
  await input.persist(batch);
  input.pending.splice(0, batch.length);
  return batch.length;
}
