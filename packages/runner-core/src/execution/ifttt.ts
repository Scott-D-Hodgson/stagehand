export interface IftttNotificationOptions {
  event: string;
  key: string;
  caseId: string;
  attempt: number;
  outcome: 'passed' | 'failed' | 'error';
  transport?: typeof fetch;
}

/*
Sends one bounded attempt notification without retaining sensitive responses.
---
Inputs: IFTTT configuration, protected key, attempt details, and optional transport.
---
Output: Whether the notification was accepted.
*/
export async function sendIftttNotification(options: IftttNotificationOptions): Promise<boolean> {
  try {
    const response = await (options.transport ?? fetch)(`https://maker.ifttt.com/trigger/${encodeURIComponent(options.event)}/with/key/${encodeURIComponent(options.key)}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ value1: options.caseId, value2: String(options.attempt), value3: options.outcome }),
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
    });
    const accepted = response.ok;
    try {
      await response.body?.cancel();
    } catch {
      return accepted;
    }
    return accepted;
  } catch {
    return false;
  }
}
