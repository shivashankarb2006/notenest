import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, fetchNotes } from '../services/api';

describe('API Client Response Guardrails', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('throws UNEXPECTED_HTML_RESPONSE instead of raw JSON parse error on 200 HTML (SPA fallback)', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response('<!doctype html><html><body>NoteNest</body></html>', {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      }),
    ) as typeof fetch;

    await expect(fetchNotes()).rejects.toMatchObject({
      name: 'ApiError',
      code: 'UNEXPECTED_HTML_RESPONSE',
      status: 200,
      message: expect.stringContaining('/notes'),
    });
  });

  it('throws UNEXPECTED_HTML_RESPONSE on 404/500 HTML error pages', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response('<!DOCTYPE html><html><title>404</title></html>', {
        status: 404,
        headers: { 'Content-Type': 'text/html' },
      }),
    ) as typeof fetch;

    await expect(fetchNotes()).rejects.toMatchObject({
      name: 'ApiError',
      code: 'UNEXPECTED_HTML_RESPONSE',
      status: 404,
    });
  });

  it('throws INVALID_CONTENT_TYPE for non-JSON 200 responses', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response('plain text ok', {
        status: 200,
        headers: { 'Content-Type': 'text/plain' },
      }),
    ) as typeof fetch;

    await expect(fetchNotes()).rejects.toMatchObject({
      name: 'ApiError',
      code: 'INVALID_CONTENT_TYPE',
      status: 200,
    });
  });

  it('throws INVALID_JSON when JSON header contains corrupted JSON', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response('{ bad json', {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    ) as typeof fetch;

    await expect(fetchNotes()).rejects.toMatchObject({
      name: 'ApiError',
      code: 'INVALID_JSON',
      status: 200,
    });
  });

  it('returns parsed array on valid application/json response', async () => {
    const sample = [
      {
        id: '1',
        title: 'Valid Note',
        content: 'Hello',
        tags: ['test'],
        colour: '#ffffff',
        pinned: false,
        createdAt: '2026-12-30T00:00:00.000Z',
        updatedAt: '2026-12-30T00:00:00.000Z',
        version: 1,
      },
    ];
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(sample), {
        status: 200,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      }),
    ) as typeof fetch;

    const result = await fetchNotes();
    expect(result).toEqual(sample);
  });

  it('throws structured ApiError on JSON 400/500 backend errors', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          error: 'title is required and cannot be empty',
          code: 'VALIDATION_ERROR',
        }),
        {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        },
      ),
    ) as typeof fetch;

    try {
      await fetchNotes();
      expect.fail('Expected fetchNotes to throw');
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect((err as ApiError).status).toBe(400);
      expect((err as ApiError).code).toBe('VALIDATION_ERROR');
      expect((err as ApiError).message).toBe('title is required and cannot be empty');
    }
  });
});
