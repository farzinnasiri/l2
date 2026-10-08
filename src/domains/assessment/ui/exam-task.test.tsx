// @vitest-environment jsdom

import { useState } from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { ExamResponse, PublicExamTask } from "../model";
import { ExamTask } from "./exam-task";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("preserves answers across passage questions and submits unanswered positions explicitly", () => {
  const task: PublicExamTask = {
    id: "reading",
    level: 1,
    section: "reading",
    kind: "comprehension",
    title: "An invitation",
    instruction: "Read the message.",
    capability: "Understand a change of plans.",
    estimatedSeconds: 120,
    passage: "Ci vediamo sabato al parco, non venerdì al cinema.",
    questions: [
      { id: "day", prompt: "Quando?", options: ["Venerdì", "Sabato"] },
      { id: "place", prompt: "Dove?", options: ["Al cinema", "Al parco"] },
      { id: "change", prompt: "Il piano cambia?", options: ["Sì", "No"] },
    ],
  };
  const changed = vi.fn();
  function Sitting() {
    const [question, setQuestion] = useState(1);
    const [response, setResponse] = useState<ExamResponse>({
      taskId: task.id,
      choices: [],
      text: "",
    });
    return (
      <>
        <ExamTask
          task={task}
          questionIndex={question}
          response={response}
          onChange={(answer) => {
            changed(answer);
            setResponse(answer);
          }}
          loadAudio={vi.fn()}
          onRecordingChange={vi.fn()}
        />
        <button onClick={() => setQuestion(0)}>Previous question</button>
        <button onClick={() => setQuestion(1)}>Next question</button>
      </>
    );
  }
  render(<Sitting />);
  expect(screen.queryByRole("group", { name: "Quando?" })).toBeNull();
  fireEvent.click(screen.getByRole("radio", { name: "Al parco" }));
  expect(changed.mock.lastCall?.[0].choices).toEqual([-1, 1, -1]);
  fireEvent.click(screen.getByRole("button", { name: "Previous question" }));
  fireEvent.click(screen.getByRole("radio", { name: "Sabato" }));
  fireEvent.click(screen.getByRole("button", { name: "Next question" }));
  expect(
    (screen.getByRole("radio", { name: "Al parco" }) as HTMLInputElement)
      .checked,
  ).toBe(true);
  expect(changed.mock.lastCall?.[0].choices).toEqual([1, 1, -1]);
});

function listeningSitting() {
  const play = vi.fn().mockResolvedValue(undefined);
  const pause = vi.fn();
  vi.stubGlobal(
    "Audio",
    class {
      play = play;
      pause = pause;
      currentTime = 0;
      onended = null;
    },
  );
  let resolveAudio!: (audio: string) => void;
  const pending = new Promise<string>((resolve) => {
    resolveAudio = resolve;
  });
  const changed = vi.fn();
  const task: PublicExamTask = {
    id: "listening",
    level: 1,
    section: "listening",
    kind: "comprehension",
    title: "A change of plans",
    instruction: "Listen to the message.",
    capability: "Understand where to meet.",
    estimatedSeconds: 120,
    questions: [
      { id: "place", prompt: "Dove?", options: ["Al parco", "Al cinema"] },
    ],
  };
  function Sitting() {
    const [response, setResponse] = useState<ExamResponse>({
      taskId: task.id,
      choices: [],
      text: "",
    });
    return (
      <ExamTask
        task={task}
        questionIndex={0}
        response={response}
        onChange={(answer) => {
          changed(answer);
          setResponse(answer);
        }}
        loadAudio={() => pending}
        onRecordingChange={vi.fn()}
      />
    );
  }
  return { ...render(<Sitting />), play, pause, changed, resolveAudio };
}

it("keeps answers entered while the listening recording loads", async () => {
  const sitting = listeningSitting();
  fireEvent.click(screen.getByRole("button", { name: "Play recording" }));
  fireEvent.click(screen.getByRole("radio", { name: "Al parco" }));
  await act(async () => {
    sitting.resolveAudio("audio");
  });
  expect(sitting.changed.mock.lastCall?.[0]).toMatchObject({
    choices: [0],
    playbackCount: 1,
  });
  sitting.unmount();
  expect(sitting.pause).toHaveBeenCalledOnce();
});

it("does not play a pending recording after leaving its question", async () => {
  const sitting = listeningSitting();
  fireEvent.click(screen.getByRole("button", { name: "Play recording" }));
  sitting.unmount();
  await act(async () => {
    sitting.resolveAudio("audio");
  });
  expect(sitting.play).not.toHaveBeenCalled();
  expect(sitting.changed).not.toHaveBeenCalled();
});
