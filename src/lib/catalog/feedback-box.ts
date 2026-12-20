/**
 * Feedback from the people using Snaben — a bug, a wrong listing, a wish — kept on the vendor's
 * deployment under one key in `AppSetting`, the way leads are, and shown on the Clients page.
 * (`feedback.ts` is something else: corrections to one batch, turned into house rules.)
 */

export const FEEDBACK_KEY = "floda.feedback";

export interface FeedbackRow {
  at: string;
  message: string;
  email: string;
  page: string;
  shop: string;
  user: string;
  version: string;
  install: string;
  key: string;
  /** The last errors that copy hit before the note was written, newest first. */
  errors?: RecentError[];
}

export interface RecentError {
  at: string;
  message: string;
  path?: string;
  where?: string;
}
