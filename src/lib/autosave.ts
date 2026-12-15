import type { SaveStatus } from '@vim-connect/ui';

export type SaveFn<T> = (value: T, options: { keepalive: boolean }) => Promise<void>;

/**
 * Saves the latest value of one setting after a short wait, one write at a time.
 *
 * - A change made while a write is in flight is saved after that write settles, so
 *   two writes for the same setting never overlap. `flush()` is the exception: the
 *   page is closing, so it sends at once.
 * - The status always describes the newest value: an older write finishing never
 *   shows "Saved" over a newer change that is still waiting.
 * - A failed write keeps its value for `retry()`.
 */
export class Autosaver<T> {
  private status: SaveStatus = 'idle';
  private waiting: { value: T } | null = null;
  private failed: { value: T } | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private inFlight = false;

  constructor(
    private readonly save: SaveFn<T>,
    private readonly onStatus: (status: SaveStatus) => void,
  ) {}

  /** Queues `value`, replacing any value still waiting, and writes it after `delayMs`. */
  schedule(value: T, delayMs = 0): void {
    this.waiting = { value };
    this.failed = null;
    this.clearTimer();
    this.setStatus('pending');
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.run();
    }, delayMs);
  }

  /** Drops a value that hasn't been written yet. A write already in flight still finishes. */
  cancel(): void {
    this.clearTimer();
    this.waiting = null;
    if (!this.inFlight) this.setStatus('idle');
  }

  retry(): void {
    if (this.failed) this.schedule(this.failed.value);
  }

  /** Sends a waiting value now, with `keepalive` so it survives the page closing. */
  flush(): void {
    if (!this.waiting) return;
    this.clearTimer();
    const { value } = this.waiting;
    this.waiting = null;
    void this.save(value, { keepalive: true }).catch(() => {});
  }

  dispose(): void {
    this.clearTimer();
    this.waiting = null;
  }

  private async run(): Promise<void> {
    if (this.inFlight || !this.waiting) return;
    const { value } = this.waiting;
    this.waiting = null;
    this.inFlight = true;
    this.setStatus('saving');
    let ok = true;
    try {
      await this.save(value, { keepalive: false });
    } catch {
      ok = false;
    }
    this.inFlight = false;
    if (this.waiting) {
      // A newer change arrived during the write. It owns the status now; if its
      // timer already fired while this write was in flight, write it straight away.
      if (!this.timer) void this.run();
      return;
    }
    if (ok) {
      this.setStatus('saved');
    } else {
      this.failed = { value };
      this.setStatus('error');
    }
  }

  private clearTimer(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private setStatus(next: SaveStatus): void {
    if (next === this.status) return;
    this.status = next;
    this.onStatus(next);
  }
}
