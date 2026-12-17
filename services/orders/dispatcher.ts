import { env, pool } from '../shared.ts';

const POLL_MS = 500;
const SEND_TIMEOUT_MS = 3_000;
const RETRY_DELAYS_S = [1, 2, 5];

interface ClaimedEvent {
  id: string;
  entityId: string;
  messageId: string;
  attempts: number;
}

// Claiming moves next_attempt_at forward, so a row left in `sending` by a crash is picked up again.
async function claimEvents(): Promise<ClaimedEvent[]> {
  const { rows } = await pool.query<ClaimedEvent>(
    `UPDATE change_event
        SET status = 'sending',
            message_id = coalesce(message_id, gen_random_uuid()),
            attempts = attempts + 1,
            next_attempt_at = now() + interval '10 seconds'
      WHERE id IN (SELECT id FROM change_event
                    WHERE status IN ('pending', 'sending') AND next_attempt_at <= now()
                    ORDER BY created_at
                    LIMIT 50
                    FOR UPDATE SKIP LOCKED)
      RETURNING id, entity_id AS "entityId", message_id AS "messageId", attempts`
  );
  return rows;
}

async function send(event: ClaimedEvent): Promise<void> {
  try {
    const response = await fetch(`${env('PRODUCTION_URL')}/internal/events`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-internal-secret': env('INTERNAL_SECRET') },
      body: JSON.stringify({ requestId: event.messageId, items: [{ id: event.entityId }] }),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`production answered ${response.status}`);
    await pool.query(`UPDATE change_event SET status = 'sent', sent_at = now(), error = NULL WHERE id = $1`, [event.id]);
  } catch (error) {
    const delay = RETRY_DELAYS_S[Math.min(event.attempts, RETRY_DELAYS_S.length) - 1];
    await pool.query(
      `UPDATE change_event
          SET status = CASE WHEN created_at < now() - interval '30 seconds'
                            THEN 'expired' ELSE 'pending' END::change_event_status,
              next_attempt_at = now() + make_interval(secs => $2),
              error = $3
        WHERE id = $1`,
      [event.id, delay, String(error)]
    );
  }
}

export async function runDispatcher(): Promise<never> {
  for (;;) {
    try {
      await Promise.all((await claimEvents()).map(send));
    } catch (error) {
      console.error('dispatcher', error);
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
}
