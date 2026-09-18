export type CommunicationTarget = {
  id: string;
  label: string;
  outcome: string;
};
export type CommunicationFamily = {
  id: string;
  label: string;
  icon: string;
  targets: CommunicationTarget[];
};

export const COMMUNICATION_FAMILIES: CommunicationFamily[] = [
  {
    id: "conversation",
    label: "Keep a conversation going",
    icon: "conversation",
    targets: [
      {
        id: "start",
        label: "Start naturally",
        outcome: "Open an ordinary conversation without sounding rehearsed.",
      },
      {
        id: "small-talk",
        label: "Make small talk",
        outcome: "Exchange a few natural turns about a shared moment.",
      },
      {
        id: "follow-up",
        label: "Ask a follow-up",
        outcome: "Show interest and keep the other person talking.",
      },
      {
        id: "close",
        label: "Close warmly",
        outcome: "Leave a conversation at a natural moment.",
      },
    ],
  },
  {
    id: "information",
    label: "Ask and find out",
    icon: "information",
    targets: [
      {
        id: "question",
        label: "Ask a clear question",
        outcome: "Get the information you need without extra explanation.",
      },
      {
        id: "answer",
        label: "Answer directly",
        outcome: "Give a useful answer before adding detail.",
      },
      {
        id: "details",
        label: "Exchange exact details",
        outcome:
          "Handle names, spelling, addresses, and other exact information.",
      },
    ],
  },
  {
    id: "repair",
    label: "Clarify and recover",
    icon: "repair",
    targets: [
      {
        id: "repeat",
        label: "Ask for repetition",
        outcome: "Recover when you miss a word or sentence.",
      },
      {
        id: "slow",
        label: "Ask someone to slow down",
        outcome: "Get a more manageable version without ending the exchange.",
      },
      {
        id: "rephrase",
        label: "Work around a missing word",
        outcome: "Describe an idea well enough to keep going.",
      },
    ],
  },
  {
    id: "description",
    label: "Describe clearly",
    icon: "description",
    targets: [
      {
        id: "person",
        label: "Describe a person",
        outcome: "Help someone identify or imagine a person.",
      },
      {
        id: "thing",
        label: "Describe a thing",
        outcome: "Explain what distinguishes an object.",
      },
      {
        id: "place",
        label: "Describe a place",
        outcome: "Make a location clear to someone who cannot see it.",
      },
    ],
  },
  {
    id: "comparison",
    label: "Compare and choose",
    icon: "comparison",
    targets: [
      {
        id: "compare",
        label: "Compare options",
        outcome: "Make the meaningful differences between alternatives clear.",
      },
      {
        id: "preference",
        label: "Express a preference",
        outcome: "Say which option fits you and why.",
      },
      {
        id: "trade-off",
        label: "Explain a trade-off",
        outcome: "Weigh competing benefits before choosing.",
      },
    ],
  },
  {
    id: "narrative",
    label: "Tell what happened",
    icon: "narrative",
    targets: [
      {
        id: "event",
        label: "Report an event",
        outcome: "Say what happened in an order another person can follow.",
      },
      {
        id: "story",
        label: "Tell a short story",
        outcome: "Give an event a clear setup, change, and outcome.",
      },
      {
        id: "update",
        label: "Give an update",
        outcome: "Explain what has changed since the last conversation.",
      },
    ],
  },
  {
    id: "coordination",
    label: "Plan and coordinate",
    icon: "coordination",
    targets: [
      {
        id: "invite",
        label: "Invite someone",
        outcome: "Make a clear invitation that is easy to answer.",
      },
      {
        id: "arrange",
        label: "Arrange time and place",
        outcome: "Agree on when and where something will happen.",
      },
      {
        id: "reschedule",
        label: "Change a plan",
        outcome: "Reschedule without losing the important details.",
      },
    ],
  },
  {
    id: "negotiation",
    label: "Request and resolve",
    icon: "negotiation",
    targets: [
      {
        id: "request",
        label: "Make a request",
        outcome: "Ask someone to do something with suitable directness.",
      },
      {
        id: "refuse",
        label: "Refuse tactfully",
        outcome: "Set a limit without creating unnecessary friction.",
      },
      {
        id: "solution",
        label: "Negotiate a solution",
        outcome: "Work toward an acceptable practical outcome.",
      },
    ],
  },
  {
    id: "explanation",
    label: "Explain how and why",
    icon: "explanation",
    targets: [
      {
        id: "reason",
        label: "Give a reason",
        outcome: "Connect a choice or event to its cause.",
      },
      {
        id: "process",
        label: "Explain a process",
        outcome: "Make a sequence of actions easy to follow.",
      },
      {
        id: "summarize",
        label: "Summarize the point",
        outcome: "Reduce a longer explanation to what matters.",
      },
    ],
  },
  {
    id: "viewpoint",
    label: "Share and discuss ideas",
    icon: "viewpoint",
    targets: [
      {
        id: "opinion",
        label: "Give an opinion",
        outcome: "State what you think and make the basis clear.",
      },
      {
        id: "disagree",
        label: "Disagree",
        outcome: "Challenge an idea without losing the conversation.",
      },
      {
        id: "qualify",
        label: "Qualify a claim",
        outcome: "Add limits, uncertainty, or exceptions precisely.",
      },
    ],
  },
];
