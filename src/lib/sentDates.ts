import type { Requirement } from "./types";

/** How long a sent requirement and its summary link stay open, as on the live site. */
export const SENT_LINK_DAYS = 90;

const DATE = new Intl.DateTimeFormat("th-TH", { dateStyle: "medium", timeZone: "Asia/Bangkok" });

/** When it was sent (createdAt is when the draft was started, updatedAt moves with the status). */
export const sentAt = (req: Requirement) => req.versions?.[0]?.at ?? req.updatedAt;
export const sentDate = (req: Requirement) => DATE.format(sentAt(req));
export const sentLinkUntil = (req: Requirement) => DATE.format(sentAt(req) + SENT_LINK_DAYS * 86_400_000);
