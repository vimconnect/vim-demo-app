import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SaveStatus } from '@vim-connect/ui';
import { Autosaver } from './autosave';

function deferred() {
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function setup() {
  const statuses: SaveStatus[] = [];
  const writes: Array<{ value: string; keepalive: boolean; done: ReturnType<typeof deferred> }> = [];
  const saver = new Autosaver<string>(
    (value, { keepalive }) => {
      const done = deferred();
      writes.push({ value, keepalive, done });
      return done.promise;
    },
    (status) => statuses.push(status),
  );
  return { saver, statuses, writes };
}

/** Lets the saver's `await` continuations run. */
const settle = () => vi.advanceTimersByTimeAsync(0);

describe('Autosaver', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('waits for the delay, then writes and reports saved', async () => {
    const { saver, statuses, writes } = setup();
    saver.schedule('#111111', 800);
    expect(statuses).toEqual(['pending']);
    await vi.advanceTimersByTimeAsync(799);
    expect(writes).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(writes.map((w) => w.value)).toEqual(['#111111']);
    expect(statuses).toEqual(['pending', 'saving']);
    writes[0].done.resolve();
    await settle();
    expect(statuses).toEqual(['pending', 'saving', 'saved']);
  });

  it('writes only the last of several quick changes', async () => {
    const { saver, writes } = setup();
    saver.schedule('#111111', 800);
    await vi.advanceTimersByTimeAsync(400);
    saver.schedule('#222222', 800);
    await vi.advanceTimersByTimeAsync(800);
    expect(writes.map((w) => w.value)).toEqual(['#222222']);
  });

  it('holds a change made during a write until that write settles', async () => {
    const { saver, statuses, writes } = setup();
    saver.schedule('read-only');
    await settle();
    saver.schedule('all');
    await settle();
    expect(writes).toHaveLength(1);
    expect(statuses.at(-1)).toBe('pending');

    writes[0].done.resolve();
    await settle();
    expect(writes.map((w) => w.value)).toEqual(['read-only', 'all']);
    // The first write finishing never shows "Saved" for the newer value still in flight.
    expect(statuses).not.toContain('saved');

    writes[1].done.resolve();
    await settle();
    expect(statuses.at(-1)).toBe('saved');
  });

  it('reports a failure and retries the failed value', async () => {
    const { saver, statuses, writes } = setup();
    saver.schedule('all');
    await settle();
    writes[0].done.reject(new Error('HTTP 500'));
    await settle();
    expect(statuses.at(-1)).toBe('error');

    saver.retry();
    await settle();
    expect(writes.map((w) => w.value)).toEqual(['all', 'all']);
    writes[1].done.resolve();
    await settle();
    expect(statuses.at(-1)).toBe('saved');
  });

  it('ignores a failure superseded by a newer change', async () => {
    const { saver, statuses, writes } = setup();
    saver.schedule('read-only');
    await settle();
    saver.schedule('all', 800);
    writes[0].done.reject(new Error('HTTP 500'));
    await settle();
    expect(statuses).not.toContain('error');
    await vi.advanceTimersByTimeAsync(800);
    expect(writes.map((w) => w.value)).toEqual(['read-only', 'all']);
  });

  it('cancel drops a waiting value', async () => {
    const { saver, statuses, writes } = setup();
    saver.schedule('#111111', 800);
    saver.cancel();
    await vi.advanceTimersByTimeAsync(800);
    expect(writes).toHaveLength(0);
    expect(statuses).toEqual(['pending', 'idle']);
  });

  it('flush sends a waiting value at once with keepalive', async () => {
    const { saver, writes } = setup();
    saver.schedule('#111111', 800);
    saver.flush();
    expect(writes).toEqual([expect.objectContaining({ value: '#111111', keepalive: true })]);
    await vi.advanceTimersByTimeAsync(800);
    expect(writes).toHaveLength(1);
  });

  it('flush sends a value waiting behind an in-flight write, without waiting for it', async () => {
    const { saver, writes } = setup();
    saver.schedule('read-only');
    await settle();
    saver.schedule('all', 800);
    saver.flush();
    expect(writes.map((w) => [w.value, w.keepalive])).toEqual([['read-only', false], ['all', true]]);
    writes[0].done.resolve();
    await vi.advanceTimersByTimeAsync(800);
    expect(writes).toHaveLength(2);
  });

  it('cancel during a write lets it finish and report its result', async () => {
    const { saver, statuses, writes } = setup();
    saver.schedule('all');
    await settle();
    saver.cancel();
    writes[0].done.resolve();
    await settle();
    expect(statuses.at(-1)).toBe('saved');
  });

  it('dispose drops a waiting value', async () => {
    const { saver, writes } = setup();
    saver.schedule('all', 800);
    saver.dispose();
    await vi.advanceTimersByTimeAsync(800);
    expect(writes).toHaveLength(0);
  });

  it('flush does nothing when nothing is waiting', () => {
    const { saver, writes } = setup();
    saver.flush();
    expect(writes).toHaveLength(0);
  });
});
