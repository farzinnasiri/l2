import type { ExamResponse } from '@backend/domains/assessment/model';

type DraftStorage = { get(key: string): string | null; set(key: string, value: string): void; remove(key: string): void };

export class AnswerQueue {
  private pending = new Map<string, ExamResponse>();
  private inFlight: Promise<void> | null = null;
  persistenceFailed = false;

  constructor(private readonly storageKey: string | null, private readonly storage: DraftStorage) {
    if (!storageKey) return;
    try {
      const stored: unknown = JSON.parse(storage.get(storageKey) ?? 'null');
      if (Array.isArray(stored)) {
        for (const answer of stored) if (answer && typeof answer.taskId === 'string' && typeof answer.text === 'string' && Array.isArray(answer.choices)) {
          this.pending.set(answer.taskId, answer as ExamResponse);
        }
      }
    } catch { this.persistenceFailed = true; }
  }

  snapshot() { return Object.fromEntries(this.pending); }
  hasPending() { return this.pending.size > 0; }
  next() { return this.pending.values().next().value; }
  put(answer: ExamResponse) { this.pending.set(answer.taskId, answer); this.persist(); }

  acknowledge(answer: ExamResponse) {
    if (this.pending.get(answer.taskId) === answer) {
      this.pending.delete(answer.taskId);
      this.persist();
    }
  }

  private persist() {
    if (!this.storageKey) return;
    try {
      if (this.pending.size) this.storage.set(this.storageKey, JSON.stringify([...this.pending.values()]));
      else this.storage.remove(this.storageKey);
      this.persistenceFailed = false;
    } catch { this.persistenceFailed = true; }
  }

  flush(work: () => Promise<void>) {
    if (this.inFlight) return this.inFlight;
    if (!this.hasPending()) return Promise.resolve();
    this.inFlight = work().finally(() => { this.inFlight = null; });
    return this.inFlight;
  }
}

