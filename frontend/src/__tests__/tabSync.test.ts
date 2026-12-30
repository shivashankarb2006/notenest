import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STORAGE_KEY } from '../constants';
import { createTabSyncClient } from '../services/tabSync';
import type { CrossTabEvent, Note } from '../types';

class FakeBroadcastChannel {
  static channels = new Map<string, Set<FakeBroadcastChannel>>();
  name: string;
  onmessage: ((event: MessageEvent<unknown>) => void) | null = null;

  constructor(name: string) {
    this.name = name;
    if (!FakeBroadcastChannel.channels.has(name)) {
      FakeBroadcastChannel.channels.set(name, new Set());
    }
    FakeBroadcastChannel.channels.get(name)!.add(this);
  }

  postMessage(data: unknown): void {
    const peers = FakeBroadcastChannel.channels.get(this.name);
    if (!peers) return;
    peers.forEach((peer) => {
      if (peer !== this && peer.onmessage) {
        peer.onmessage({ data } as MessageEvent<unknown>);
      }
    });
  }

  close(): void {
    FakeBroadcastChannel.channels.get(this.name)?.delete(this);
    this.onmessage = null;
  }
}

const sampleNote: Note = {
  id: 'sync-1',
  title: 'Synced Note',
  content: 'Across tabs',
  tags: ['tabs'],
  colour: '#e0f2fe',
  pinned: true,
  createdAt: '2026-12-30T00:00:00.000Z',
  updatedAt: '2026-12-30T00:00:00.000Z',
  version: 1,
};

describe('tabSync (BroadcastChannel + storage fallback)', () => {
  const originalBC = globalThis.BroadcastChannel;

  beforeEach(() => {
    FakeBroadcastChannel.channels.clear();
    globalThis.BroadcastChannel = FakeBroadcastChannel as unknown as typeof BroadcastChannel;
  });

  afterEach(() => {
    globalThis.BroadcastChannel = originalBC;
  });

  it('synchronizes create, update, and delete between Tab A and Tab B without self-echo', () => {
    const tabA = createTabSyncClient();
    const tabB = createTabSyncClient();

    const receivedA: CrossTabEvent[] = [];
    const receivedB: CrossTabEvent[] = [];

    tabA.subscribe((evt) => receivedA.push(evt));
    tabB.subscribe((evt) => receivedB.push(evt));

    tabA.emitNoteCreated(sampleNote);
    tabB.emitNoteUpdated({ ...sampleNote, title: 'Edited in B', version: 2 });
    tabA.emitNoteDeleted(sampleNote.id);

    expect(receivedB.map((e) => e.type)).toEqual(['note:created', 'note:deleted']);
    expect(receivedA.map((e) => e.type)).toEqual(['note:updated']);

    tabA.destroy();
    tabB.destroy();
  });

  it('falls back to window storage events and cleans up listeners on destroy', () => {
    const listener = vi.fn();
    const client = createTabSyncClient();
    client.subscribe(listener);

    window.dispatchEvent(
      new StorageEvent('storage', {
        key: STORAGE_KEY,
        newValue: JSON.stringify([sampleNote]),
      }),
    );

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener.mock.calls[0][0].type).toBe('notes:replaced');
    expect(listener.mock.calls[0][0].notes).toHaveLength(1);

    client.destroy();

    window.dispatchEvent(
      new StorageEvent('storage', {
        key: STORAGE_KEY,
        newValue: JSON.stringify([]),
      }),
    );
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
