import { describe, expect, it } from "vitest";
import { z } from "zod";
import { guidedLearningTurnSchema } from "./guided_learning";

describe("guided learning structured output", () => {
  it("requires every response property in strict JSON schema mode", () => {
    const schema = z.toJSONSchema(guidedLearningTurnSchema) as {
      properties?: Record<string, unknown>;
      required?: string[];
    };

    const visit = (value: unknown) => {
      if (Array.isArray(value)) {
        value.forEach(visit);
        return;
      }
      if (!value || typeof value !== "object") return;

      const node = value as {
        properties?: Record<string, unknown>;
        required?: string[];
      };
      if (node.properties) {
        expect(new Set(node.required)).toEqual(
          new Set(Object.keys(node.properties)),
        );
      }
      Object.values(value).forEach(visit);
    };

    visit(schema);
  });
});
