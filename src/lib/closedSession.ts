// Demo: after "เสร็จสิ้น" the link is closed — one company sends once, as on the live site
// (21 Dec 2026). Every client page then shows the closed page (/done). It lives in memory
// only, so a refresh (F5) starts the demo over from the landing page.

export type ClosedSession = { id: string; company: string };

let closed: ClosedSession | null = null;

export function closeSession(c: ClosedSession) {
  closed = c;
}

export function closedSession(): ClosedSession | null {
  return closed;
}

/** The header logo (22 Dec 2026): goes home from any page, the closed one too, as a refresh would. */
export function reopenSession() {
  closed = null;
}
