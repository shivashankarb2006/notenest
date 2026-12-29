import { io as createClient, type Socket } from 'socket.io-client';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { startServer, type NoteNestServerInstance } from '../src/server';
import type { Note, NoteDeletedPayload } from '../src/types';

function waitForEvent<T>(socket: Socket, eventName: string, timeoutMs = 5000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timed out waiting for socket event "${eventName}"`));
    }, timeoutMs);

    socket.once(eventName, (payload: T) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

function connectClient(port: number): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const socket = createClient(`http://127.0.0.1:${port}`, {
      transports: ['websocket'],
      reconnection: true,
      reconnectionDelay: 150,
    });

    const timer = setTimeout(() => {
      socket.disconnect();
      reject(new Error('Timed out connecting Socket.IO client'));
    }, 5000);

    socket.once('connect', () => {
      clearTimeout(timer);
      resolve(socket);
    });

    socket.once('connect_error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

describe('NoteNest Socket.IO Real-Time Sync', () => {
  let server: NoteNestServerInstance | null = null;
  const sockets: Socket[] = [];

  afterEach(async () => {
    while (sockets.length > 0) {
      sockets.pop()?.disconnect();
    }
    if (server) {
      await server.close();
      server = null;
    }
  });

  it('broadcasts note:created, note:updated, and note:deleted to multiple clients', async () => {
    server = await startServer(0, ':memory:');
    const addr = server.httpServer.address();
    const port = typeof addr === 'object' && addr !== null ? addr.port : 0;

    const clientA = await connectClient(port);
    const clientB = await connectClient(port);
    sockets.push(clientA, clientB);

    // 1. CREATE
    const createdPromiseA = waitForEvent<Note>(clientA, 'note:created');
    const createdPromiseB = waitForEvent<Note>(clientB, 'note:created');

    const postRes = await request(`http://127.0.0.1:${port}`)
      .post('/notes')
      .send({
        title: 'Live Sync Note',
        content: 'Created from client A',
        tags: ['realtime'],
        colour: '#ede9fe',
        pinned: false,
      });

    expect(postRes.status).toBe(201);
    const [createdOnA, createdOnB] = await Promise.all([
      createdPromiseA,
      createdPromiseB,
    ]);

    expect(createdOnA.id).toBe(postRes.body.id);
    expect(createdOnB.id).toBe(postRes.body.id);
    expect(createdOnB.title).toBe('Live Sync Note');

    // 2. UPDATE
    const updatedPromiseA = waitForEvent<Note>(clientA, 'note:updated');
    const updatedPromiseB = waitForEvent<Note>(clientB, 'note:updated');

    const putRes = await request(`http://127.0.0.1:${port}`)
      .put(`/notes/${postRes.body.id}`)
      .send({
        title: 'Live Sync Note (Edited)',
        pinned: true,
      });

    expect(putRes.status).toBe(200);
    const [updatedOnA, updatedOnB] = await Promise.all([
      updatedPromiseA,
      updatedPromiseB,
    ]);

    expect(updatedOnA.title).toBe('Live Sync Note (Edited)');
    expect(updatedOnA.pinned).toBe(true);
    expect(updatedOnA.version).toBe(2);
    expect(updatedOnB.version).toBe(2);

    // 3. DELETE
    const deletedPromiseA = waitForEvent<NoteDeletedPayload>(clientA, 'note:deleted');
    const deletedPromiseB = waitForEvent<NoteDeletedPayload>(clientB, 'note:deleted');

    const delRes = await request(`http://127.0.0.1:${port}`).delete(
      `/notes/${postRes.body.id}`,
    );
    expect(delRes.status).toBe(200);

    const [deletedOnA, deletedOnB] = await Promise.all([
      deletedPromiseA,
      deletedPromiseB,
    ]);
    expect(deletedOnA.id).toBe(postRes.body.id);
    expect(deletedOnB.id).toBe(postRes.body.id);
  });

  it('supports client disconnect, reconnect, and continues receiving events without duplicates', async () => {
    server = await startServer(0, ':memory:');
    const addr = server.httpServer.address();
    const port = typeof addr === 'object' && addr !== null ? addr.port : 0;

    const client = await connectClient(port);
    sockets.push(client);

    const receivedIds: string[] = [];
    client.on('note:created', (note: Note) => {
      receivedIds.push(note.id);
    });

    client.disconnect();
    expect(client.connected).toBe(false);

    const reconnectPromise = waitForEvent<void>(client, 'connect');
    client.connect();
    await reconnectPromise;
    expect(client.connected).toBe(true);

    const res = await request(`http://127.0.0.1:${port}`)
      .post('/notes')
      .send({ title: 'After Reconnect' });
    expect(res.status).toBe(201);

    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(receivedIds).toEqual([res.body.id]);
  });
});
