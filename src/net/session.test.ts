import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hello } from './protocol';

interface FakeAction {
  send: ReturnType<typeof vi.fn>;
  receive?: (data: unknown, meta: { peerId: string }) => void;
}

const fake = vi.hoisted(() => ({
  actions: new Map<string, FakeAction>(),
  peerJoin: undefined as undefined | ((peer: { peerId: string }) => void),
}));

vi.mock('trystero', () => ({
  joinRoom: () => ({
    makeAction(name: string) {
      const action: FakeAction = { send: vi.fn(async () => {}) };
      fake.actions.set(name, action);
      return { send: action.send, onMessage: (handler: FakeAction['receive']) => (action.receive = handler) };
    },
    onPeerJoin: (handler: (peer: { peerId: string }) => void) => (fake.peerJoin = handler),
    onPeerLeave: () => {},
    onError: () => {},
    getSelf: async () => ({ peerId: 'self' }),
    getPeers: () => ({}),
  }),
}));

const { Session } = await import('./session');

const events = () => ({
  onPeerJoin: vi.fn(),
  onPeerLeave: vi.fn(),
  onHello: vi.fn(),
  onState: vi.fn(),
  onThrow: vi.fn(),
  onHit: vi.fn(),
  onFreeze: vi.fn(),
});

describe('Session hello', () => {
  beforeEach(() => fake.actions.clear());

  it('greets each new peer with the current name and character', () => {
    const session = new Session('room', { name: 'Ana', character: 'penguin' }, events());
    const hello = fake.actions.get('hello')!;

    fake.peerJoin!({ peerId: 'p1' });
    expect(hello.send).toHaveBeenLastCalledWith({ name: 'Ana', character: 'penguin' }, { target: 'p1' });

    // Switching character re-announces to everyone, and later joiners get the new one
    const switched: Hello = { name: 'Ana', character: 'polarBear' };
    session.sendHello(switched);
    expect(hello.send).toHaveBeenLastCalledWith(switched);
    fake.peerJoin!({ peerId: 'p2' });
    expect(hello.send).toHaveBeenLastCalledWith(switched, { target: 'p2' });
  });

  it('passes incoming hellos through for validation by the caller', () => {
    const handlers = events();
    new Session('room', { name: 'Ana', character: 'snowman' }, handlers);
    fake.actions.get('hello')!.receive!({ name: 'Bo', character: 'yeti' }, { peerId: 'p1' });
    expect(handlers.onHello).toHaveBeenCalledWith('p1', { name: 'Bo', character: 'yeti' });
  });
});
