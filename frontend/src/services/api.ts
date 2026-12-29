import { API_BASE_URL } from '../constants';
import type { Note, NotePayload } from '../types';

export class ApiError extends Error {
  public readonly status: number;
  public readonly code?: string;
  public readonly details?: string[];

  constructor(message: string, status: number, code?: string, details?: string[]) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function parseErrorResponse(response: Response): Promise<ApiError> {
  try {
    const body = (await response.json()) as {
      error?: string;
      code?: string;
      details?: string[];
    };
    return new ApiError(
      body.error || `Request failed with status ${response.status}`,
      response.status,
      body.code,
      body.details,
    );
  } catch {
    return new ApiError(
      `Request failed with status ${response.status}`,
      response.status,
    );
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
      ...init,
    });
  } catch {
    throw new ApiError(
      'Unable to reach the NoteNest server. Please check that the backend is running.',
      0,
      'NETWORK_ERROR',
    );
  }

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  return (await response.json()) as T;
}

export async function fetchNotes(): Promise<Note[]> {
  return requestJson<Note[]>('/notes', { method: 'GET' });
}

export async function createNote(payload: NotePayload): Promise<Note> {
  return requestJson<Note>('/notes', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateNote(
  id: string,
  payload: Partial<NotePayload>,
): Promise<Note> {
  return requestJson<Note>(`/notes/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function deleteNote(
  id: string,
): Promise<{ message: string; id: string }> {
  return requestJson<{ message: string; id: string }>(
    `/notes/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
  );
}
