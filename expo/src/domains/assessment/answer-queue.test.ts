import { describe, expect, it } from 'vitest';
import { AnswerQueue } from './answer-queue';

describe('Examination draft recovery', () => {
  it('restores a recording after reopening and preserves an edit until that version is acknowledged', () => {
    const local = new Map<string, string>();
    const storage = {
      get: (key: string) => local.get(key) ?? null,
      set: (key: string, value: string) => { local.set(key, value); },
      remove: (key: string) => { local.delete(key); },
    };
    const key = 'learner-1:examination-1';
    const audio = { taskId: 'speaking-1', choices: [], text: '', audioBase64: 'AAECAw==', mimeType: 'audio/mp4', audioSeconds: 9 };
    const initial = new AnswerQueue(key, storage);
    initial.put(audio);

    const reopened = new AnswerQueue(key, storage);
    expect(reopened.next()).toEqual(audio);
    expect(new AnswerQueue('learner-2:examination-1', storage).hasPending()).toBe(false);

    const submitted = reopened.next()!;
    const replacement = { ...submitted, audioBase64: 'BAUGBw==' };
    reopened.put(replacement);
    reopened.acknowledge(submitted);
    expect(new AnswerQueue(key, storage).next()).toEqual(replacement);

    reopened.acknowledge(replacement);
    expect(new AnswerQueue(key, storage).hasPending()).toBe(false);
  });
});
