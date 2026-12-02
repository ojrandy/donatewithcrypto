import type { Db } from "./db.ts";

/**
 * Transactional outbox: call inside the same transaction as the change it reports,
 * so an email exists if and only if the change committed. A sender drains it over SMTP.
 */
export function queueMail(db: Db, now: number, to: string, subject: string, body: string): void {
  db.prepare("INSERT INTO mail_outbox (to_addr, subject, body, created_at) VALUES (?, ?, ?, ?)").run(to, subject, body, now);
}

export type OutboxRow = { id: number; to_addr: string; subject: string; body: string; attempts: number };

export function pendingMail(db: Db, limit = 20): OutboxRow[] {
  return db
    .prepare("SELECT id, to_addr, subject, body, attempts FROM mail_outbox WHERE sent_at IS NULL AND attempts < 8 ORDER BY id LIMIT ?")
    .all(limit) as OutboxRow[];
}

export function markMailSent(db: Db, id: number, now: number): void {
  db.prepare("UPDATE mail_outbox SET sent_at = ?, attempts = attempts + 1 WHERE id = ?").run(now, id);
}

export function markMailFailed(db: Db, id: number, error: string): void {
  db.prepare("UPDATE mail_outbox SET attempts = attempts + 1, last_error = ? WHERE id = ?").run(error.slice(0, 500), id);
}
