import type { ZonePhotoPremise } from "./types";

/** Photos worth a reaction. Each one has a payoff the learner can spot without reading anything in the picture. */
export const ZONE_PHOTO_PREMISES: ZonePhotoPremise[] = [
  { key: "tiny-flat", scene: "a tiny studio flat where the shower stands right next to the bed", detail: "the shower beside the bed", payoff: "a flat so small the shower is next to the bed" },
  { key: "fridge-one-thing", scene: "an open, empty fridge with a single shoe on the middle shelf", detail: "the shoe on the shelf", payoff: "the only thing in the fridge is a shoe" },
  { key: "cat-on-laptop", scene: "a cat asleep across an open laptop keyboard on a desk with a cold cup of coffee", detail: "the cat lying on the keyboard", payoff: "the cat has taken over the work" },
  { key: "giant-pizza", scene: "a person’s hands holding a pizza slice bigger than their whole torso, at a street stall", detail: "the huge slice", payoff: "one slice the size of a person" },
  { key: "chair-in-shower", scene: "a bathroom with a wooden kitchen chair standing inside the shower", detail: "the chair in the shower", payoff: "why is there a chair in the shower?" },
  { key: "dog-in-sunglasses", scene: "a dog wearing sunglasses lying on a beach towel under an umbrella", detail: "the dog’s sunglasses", payoff: "the dog is on holiday and you are not" },
  { key: "mountain-of-dishes", scene: "a kitchen sink with a tall, wobbly tower of dirty dishes", detail: "the tower of dishes", payoff: "nobody has washed up in days" },
  { key: "parking-skill", scene: "a tiny car parked perfectly sideways into a narrow gap between two cars on an Italian street", detail: "the car parked sideways", payoff: "parking at an expert level" },
  { key: "espresso-giant-cup", scene: "a tiny espresso served at the bottom of an enormous coffee mug on a café table", detail: "the tiny coffee in the huge mug", payoff: "a huge mug for a sip of coffee" },
  { key: "rain-one-cloud", scene: "a sunny park with a single small dark cloud raining on one bench", detail: "the cloud raining on the bench", payoff: "bad luck with your own private rain cloud" },
  { key: "plant-dead", scene: "a dried-out, brown house plant on a windowsill with a sticky note shaped like a heart on the pot", detail: "the dead plant", payoff: "a plant that did not make it" },
  { key: "suitcase-overflowing", scene: "an overstuffed suitcase that won’t close, with clothes spilling out the sides, on a bed", detail: "the suitcase spilling clothes", payoff: "packing for two days, bringing everything" },
  { key: "train-crowded", scene: "a crowded morning train carriage with one person happily asleep across three seats", detail: "the person across three seats", payoff: "someone has the whole row to themselves" },
  { key: "gelato-melting", scene: "a child-sized hand holding a gelato cone melting fast in the summer sun, drips everywhere", detail: "the melting gelato", payoff: "eat it fast or lose it" },
  { key: "alarm-clocks", scene: "a bedside table with five different alarm clocks all set and ready", detail: "the five alarm clocks", payoff: "someone who really can’t wake up" },
  { key: "beach-umbrellas", scene: "an Italian beach packed with rows and rows of identical striped umbrellas, no sand visible", detail: "the endless umbrellas", payoff: "good luck finding your spot" },
];
