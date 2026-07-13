import { createChatModel } from "@/lib/ai-service";

export function createGuidedLearningModel(temperature = 0.45) {
  return createChatModel("guidedLearning", temperature);
}
