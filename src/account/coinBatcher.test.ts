import { describe, expect, it } from 'vitest';
import { CoinBatcher, type AwardResult } from './coinBatcher';

function fakeServer(answers: ((amount: number) => AwardResult)[] = []) {
  const calls: [number, string][] = [];
  let coins = 0;
  const send = async (amount: number, reason: string): Promise<AwardResult> => {
    calls.push([amount, reason]);
    const answer = answers.shift();
    if (answer) return answer(amount);
    coins += amount;
    return { ok: true, coins };
  };
  return { calls, send };
}

describe('CoinBatcher', () => {
  it('batches awards per reason and splits them into requests of at most 10', async () => {
    const server = fakeServer();
    const balances: number[] = [];
    const batcher = new CoinBatcher(server.send, (c) => balances.push(c));
    for (let i = 0; i < 23; i++) batcher.add(1, 'snowball-hit');
    batcher.add(2, 'bonus');
    expect(batcher.pendingTotal).toBe(25);

    await batcher.flush();
    expect(server.calls).toEqual([
      [10, 'snowball-hit'],
      [10, 'snowball-hit'],
      [3, 'snowball-hit'],
      [2, 'bonus'],
    ]);
    expect(balances.at(-1)).toBe(25);
    expect(batcher.pendingTotal).toBe(0);
  });

  it('does nothing when there is nothing to send', async () => {
    const server = fakeServer();
    await new CoinBatcher(server.send, () => {}).flush();
    expect(server.calls).toEqual([]);
  });

  it('keeps coins for the next flush after a transient failure', async () => {
    const server = fakeServer([() => ({ ok: false, retry: true })]);
    const batcher = new CoinBatcher(server.send, () => {});
    batcher.add(3, 'snowball-hit');
    batcher.add(1, 'other');
    await batcher.flush();
    expect(batcher.pendingTotal).toBe(4);

    await batcher.flush();
    expect(server.calls.slice(1)).toEqual([
      [3, 'snowball-hit'],
      [1, 'other'],
    ]);
    expect(batcher.pendingTotal).toBe(0);
  });

  it('treats a thrown error as transient', async () => {
    const batcher = new CoinBatcher(async () => Promise.reject(new Error('offline')), () => {});
    batcher.add(5, 'snowball-hit');
    await batcher.flush();
    expect(batcher.pendingTotal).toBe(5);
  });

  it('drops coins the server rejects (e.g. rate cap) instead of retrying forever', async () => {
    const server = fakeServer([() => ({ ok: false, retry: false, coins: 200 })]);
    const balances: number[] = [];
    const batcher = new CoinBatcher(server.send, (c) => balances.push(c));
    batcher.add(15, 'snowball-hit');
    await batcher.flush();
    expect(server.calls).toEqual([[10, 'snowball-hit']]);
    expect(batcher.pendingTotal).toBe(0);
    expect(balances).toEqual([200]);
  });

  it('counts requests in flight as pending, and accepts new coins during a flush', async () => {
    let release!: () => void;
    const batcher = new CoinBatcher(
      (amount) => new Promise((resolve) => (release = () => resolve({ ok: true, coins: amount }))),
      () => {},
    );
    batcher.add(4, 'snowball-hit');
    const flushing = batcher.flush();
    await Promise.resolve();
    batcher.add(1, 'snowball-hit');
    expect(batcher.pendingTotal).toBe(5);
    release();
    await flushing;
    expect(batcher.pendingTotal).toBe(1);
    expect(batcher.drain()).toBe(1);
    expect(batcher.pendingTotal).toBe(0);
  });

  it('ignores zero, negative and NaN awards', () => {
    const batcher = new CoinBatcher(async () => ({ ok: true, coins: 0 }), () => {});
    batcher.add(0, 'x');
    batcher.add(-3, 'x');
    batcher.add(Number.NaN, 'x');
    expect(batcher.pendingTotal).toBe(0);
  });
});
