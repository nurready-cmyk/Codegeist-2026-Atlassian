/**
 * Plan B for a busy Jira: when it answers 429 ("too many requests") the request was not processed,
 * so it is safe to send again. Waits as long as Jira asks (Retry-After), at most 3 seconds,
 * and tries at most twice more. Other errors are returned as they are: repeating a create
 * after a 5xx could make a second issue.
 */
export const retryTiming = { baseMs: 500, maxWaitMs: 3000, retries: 2 };

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function withRetry(send) {
  for (let attempt = 0; ; attempt++) {
    const res = await send();
    if (res.status !== 429 || attempt >= retryTiming.retries) return res;
    const asked = Number(res.headers?.get?.('Retry-After')) * 1000;
    await sleep(Math.min(retryTiming.maxWaitMs, asked > 0 ? asked : retryTiming.baseMs * (attempt + 1)));
  }
}
