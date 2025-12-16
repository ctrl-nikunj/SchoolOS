import { workerPool as pool } from "../../db/worker";
import { sendActivationEmail } from '../utils/mailer'

const BATCH_SIZE = 20;
const SLEEP_MS = 2000;

async function processEmails() {
    while (true) {
        try {
            const jobs = await pool`
                            SELECT *
                            FROM email_outbox
                            WHERE status = 'PENDING'
                            AND next_retry_at <= NOW()
                            ORDER BY created_at
                            LIMIT ${BATCH_SIZE}
                            FOR UPDATE SKIP LOCKED
                        `;

            if (jobs.length === 0) {
                // Nothing to process, sleep
                await Bun.sleep(SLEEP_MS);
                continue;
            }

            for (const job of jobs) {
                try {
                    if (job.type === "USER_ACTIVATION") {
                        const payload = typeof job.payload === 'string'
                            ? JSON.parse(job.payload)
                            : job.payload;

                        const { userId, email } = payload;

                        const activation = await pool`
                                        SELECT token
                                        FROM user_activations
                                        WHERE user_id = ${userId}
                                            AND expires_at > NOW()
                                        `;

                        if (!activation.length) {
                            throw new Error("Activation token missing or expired");
                        }

                        await sendActivationEmail(email, activation[0].token)

                        await pool`
                    UPDATE email_outbox
                    SET status = 'SENT', sent_at = NOW()
                    WHERE id = ${job.id}
                `;
                    }
                } catch (err) {
                    await pool`
                    UPDATE email_outbox
                    SET
                      attempts = attempts + 1,
                      status = CASE
                        WHEN attempts >= 5 THEN 'FAILED'
                        ELSE 'PENDING'
                      END,
                      next_retry_at = NOW() + INTERVAL '5 minutes',
                      last_error = ${String(err)}
                    WHERE id = ${job.id}
                `;
                }
            }
        } catch (err) {
            console.error("Worker error", err);
            // Optional: sleep longer on error
            await Bun.sleep(5000);
        }
    }
}

// Start the worker
processEmails();
