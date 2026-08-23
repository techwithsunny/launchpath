type Bucket = { attempts: number; windowStartedAt: number };

export class ProcessFixedWindowRateLimiter {
  private readonly buckets = new Map<string, Bucket>();

  consume(
    input: Readonly<{
      key: string;
      now: number;
      limit: number;
      windowMilliseconds: number;
    }>,
  ): Readonly<{ allowed: boolean; remaining: number; resetAt: number }> {
    const current = this.buckets.get(input.key);
    if (
      current === undefined ||
      current.windowStartedAt + input.windowMilliseconds <= input.now
    ) {
      this.buckets.set(input.key, {
        attempts: 1,
        windowStartedAt: input.now,
      });
      return {
        allowed: true,
        remaining: Math.max(0, input.limit - 1),
        resetAt: input.now + input.windowMilliseconds,
      };
    }
    const allowed = current.attempts < input.limit;
    if (allowed) current.attempts += 1;
    return {
      allowed,
      remaining: Math.max(0, input.limit - current.attempts),
      resetAt: current.windowStartedAt + input.windowMilliseconds,
    };
  }
}

export const publicExportRateLimiter = new ProcessFixedWindowRateLimiter();
