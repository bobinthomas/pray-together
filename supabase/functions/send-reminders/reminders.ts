/** Sends the reminders that are due. No imports, so the tests can run it in Node. */

export interface Reminder {
  user_id: string;
  key: string;
  kind: "before30" | "before10" | "daily";
  title: string | null;
  url: string;
  subscription: unknown;
}

export interface PushSubscription {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

/** 'gone': the phone no longer accepts reminders. 'failed': try again at the next check. */
export type Delivery = "sent" | "gone" | "failed";

export interface Tools {
  /** Due reminders, already marked as sent. An empty list means there are no more. */
  claim: () => Promise<Reminder[]>;
  deliver: (subscription: PushSubscription, payload: string) => Promise<Delivery>;
  /** Forget a subscription that no longer works. */
  forget: (reminder: Reminder) => Promise<void>;
  /** Take back the mark, so that the next check tries again. */
  release: (reminder: Reminder) => Promise<void>;
}

const PUSH_HOSTS = [
  "fcm.googleapis.com",
  "push.services.mozilla.com",
  "push.apple.com",
  "notify.windows.com",
];
const MAX_BATCHES = 20;
const AT_ONCE = 25;

/**
 * People can store any text as their subscription. Only accept the real push
 * services, so the server cannot be made to call other addresses.
 */
export function readSubscription(value: unknown): PushSubscription | null {
  const sub = value as Partial<PushSubscription> | null;
  if (typeof sub?.endpoint !== "string") return null;
  if (typeof sub.keys?.p256dh !== "string" || typeof sub.keys.auth !== "string") return null;
  let url: URL;
  try {
    url = new URL(sub.endpoint);
  } catch {
    return null;
  }
  const known = PUSH_HOSTS.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`));
  if (url.protocol !== "https:" || url.port !== "" || !known) return null;
  return { endpoint: url.href, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } };
}

async function sendOne(reminder: Reminder, tools: Tools): Promise<Delivery> {
  const subscription = readSubscription(reminder.subscription);
  let result: Delivery = "gone";
  if (subscription) {
    // The phone adds the words, in the language chosen in the app.
    const { kind, title, url, key } = reminder;
    try {
      result = await tools.deliver(subscription, JSON.stringify({ kind, title, url, tag: key }));
    } catch {
      result = "failed";
    }
  }
  if (result === "gone") await tools.forget(reminder);
  if (result === "failed") await tools.release(reminder);
  return result;
}

export async function sendReminders(tools: Tools): Promise<Record<Delivery, number>> {
  const counts = { sent: 0, gone: 0, failed: 0 };
  const failed: Reminder[] = [];
  // Released reminders would be claimed again in this run, so release them at the end.
  const later: Tools = { ...tools, release: async (reminder) => void failed.push(reminder) };
  for (let batch = 0; batch < MAX_BATCHES; batch++) {
    const due = await tools.claim();
    if (due.length === 0) break;
    for (let i = 0; i < due.length; i += AT_ONCE) {
      const results = await Promise.all(due.slice(i, i + AT_ONCE).map((r) => sendOne(r, later)));
      for (const result of results) counts[result]++;
    }
  }
  await Promise.all(failed.map((reminder) => tools.release(reminder)));
  return counts;
}
