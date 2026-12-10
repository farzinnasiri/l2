export type PushMessage = {
  to: string;
  title?: string;
  body: string;
  data?: Record<string, unknown>;
  categoryId?: string;
  sound?: "default";
};

export type PushTicket =
  | { status: "ok"; id: string }
  | { status: "error"; message: string; details?: { error?: string } };

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

export function isExpoPushToken(token: string) {
  return /^Expo(nent)?PushToken\[.+\]$/.test(token);
}

export function deviceIsGone(ticket: PushTicket) {
  return ticket.status === "error" && ticket.details?.error === "DeviceNotRegistered";
}

export async function sendExpoPush(messages: PushMessage[]): Promise<PushTicket[]> {
  if (!messages.length) return [];
  const accessToken = process.env.EXPO_ACCESS_TOKEN;
  const response = await fetch(EXPO_PUSH_URL, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: JSON.stringify(messages),
  });
  const payload = await response.json().catch(() => null) as { data?: PushTicket[]; errors?: { message: string }[] } | null;
  if (!response.ok || !payload?.data) {
    throw new Error(`Expo push failed (${response.status}): ${payload?.errors?.map((error) => error.message).join("; ") ?? "no response body"}`);
  }
  return payload.data;
}
