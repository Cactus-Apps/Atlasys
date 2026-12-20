import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "@/lib/auth/supabase";
import { logError } from "@/lib/logs/errorLog";

export type FeedbackType = "bugreport" | "feedback";

const RATE_LIMIT_KEY = "atlasys_feedback_submissions";
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX = 3;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class FeedbackRateLimitError extends Error {}
export class FeedbackValidationError extends Error {}

async function checkRateLimit(): Promise<void> {
  const now = Date.now();
  let timestamps: number[] = [];
  try {
    const raw = await AsyncStorage.getItem(RATE_LIMIT_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        timestamps = parsed.filter(
          (v): v is number => typeof v === "number" && Number.isFinite(v),
        );
      }
    }
  } catch (err) {
    logError(err, "feedback-rate-limit-read");
  }

  const recent = timestamps.filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX) {
    throw new FeedbackRateLimitError();
  }

  try {
    await AsyncStorage.setItem(
      RATE_LIMIT_KEY,
      JSON.stringify([...recent, now]),
    );
  } catch (err) {
    logError(err, "feedback-rate-limit-write");
  }
}

export async function submitFeedback(params: {
  type: FeedbackType;
  message: string;
  appVersion: string;
  contact?: string | null;
}): Promise<void> {
  const message = params.message.trim();
  const contact = params.contact?.trim() || null;

  if (!message || message.length > 5000) {
    throw new FeedbackValidationError();
  }
  if (contact && (contact.length < 3 || contact.length > 254)) {
    throw new FeedbackValidationError();
  }
  if (contact && !EMAIL_PATTERN.test(contact)) {
    throw new FeedbackValidationError();
  }

  await checkRateLimit();

  const { error } = await supabase.from("feedback").insert({
    type: params.type,
    message,
    app_version: params.appVersion,
    contact,
  });

  if (error) {
    logError(error, "feedback-submit");
    throw error;
  }
}
