import { API_BASE_URL } from '../constants';
import type { Note, NotePayload } from '../types';

export class ApiError extends Error {
  public readonly status: number;
  public readonly code?: string;
  public readonly endpoint?: string;
  public readonly details?: string[];

  constructor(
    message: string,
    status: number,
    code?: string,
    details?: string[],
    endpoint?: string,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.endpoint = endpoint;
  }
}

function isHtmlPayload(contentType: string, bodyText: string): boolean {
  if (contentType.toLowerCase().includes('text/html')) {
    return true;
  }
  const trimmed = bodyText.trimStart().toLowerCase();
  return trimmed.startsWith('<!doctype html') || trimmed.startsWith('<html');
}

function isJsonContentType(contentType: string): boolean {
  const normalized = contentType.toLowerCase();
  return normalized.includes('application/json') || normalized.includes('+json');
}

async function readSafeText(response: Response): Promise<string> {
  try {
    return await response.text();
  } catch {
    return '';
  }
}

async function parseErrorResponse(
  response: Response,
  method: string,
  endpoint: string,
): Promise<ApiError> {
  const contentType = response.headers.get('content-type') ?? '';
  const bodyText = await readSafeText(response);

  if (isHtmlPayload(contentType, bodyText)) {
    console.error('[NoteNest API Diagnostic] Received HTML error response', {
      method,
      endpoint,
      status: response.status,
      contentType,
    });
    return new ApiError(
      `API request failed (${method} ${endpoint}): server returned an HTML page (HTTP ${response.status}) instead of JSON.`,
      response.status,
      'UNEXPECTED_HTML_RESPONSE',
      undefined,
      endpoint,
    );
  }

  if (isJsonContentType(contentType) || bodyText.trim().startsWith('{')) {
    try {
      const body = JSON.parse(bodyText) as {
        error?: string;
        code?: string;
        details?: string[];
      };
      return new ApiError(
        body.error || `Request failed with status ${response.status} (${method} ${endpoint})`,
        response.status,
        body.code,
        body.details,
        endpoint,
      );
    } catch {
      // Fall through to generic diagnostic error below
    }
  }

  return new ApiError(
    `Request failed with status ${response.status} (${method} ${endpoint}).`,
    response.status,
    'HTTP_ERROR',
    undefined,
    endpoint,
  );
}

export function buildApiEndpoint(path: string): string {
  return `${API_BASE_URL}${path}`;
}

export function isApiConfigured(): boolean {
  return Boolean(API_BASE_URL) || import.meta.env.DEV;
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const method = (init?.method ?? 'GET').toUpperCase();
  const endpoint = buildApiEndpoint(path);

  if (!isApiConfigured()) {
    console.error('[NoteNest API Diagnostic] Missing production API base URL', {
      method,
      path,
      expectedEnv: 'VITE_API_URL',
    });
    throw new ApiError(
      'Backend API URL is not configured for this deployment. Set VITE_API_URL to your deployed Render backend URL and redeploy the frontend.',
      0,
      'MISSING_API_URL',
      undefined,
      path,
    );
  }

  let response: Response;
  try {
    response = await fetch(endpoint, {
      headers: {
        Accept: 'application/json',
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init?.headers ?? {}),
      },
      ...init,
    });
  } catch (err) {
    console.error('[NoteNest API Diagnostic] Network failure', {
      method,
      endpoint,
      error: err instanceof Error ? err.message : String(err),
    });
    throw new ApiError(
      `Unable to reach the NoteNest backend (${method} ${endpoint}). Check that the backend service is running and CORS allows this origin.`,
      0,
      'NETWORK_ERROR',
      undefined,
      endpoint,
    );
  }

  if (!response.ok) {
    throw await parseErrorResponse(response, method, endpoint);
  }

  const contentType = response.headers.get('content-type') ?? '';
  const bodyText = await readSafeText(response);

  if (isHtmlPayload(contentType, bodyText)) {
    console.error('[NoteNest API Diagnostic] Expected JSON but received HTML', {
      method,
      endpoint,
      status: response.status,
      contentType,
    });
    throw new ApiError(
      `Backend configuration error (${method} ${endpoint}): received HTML instead of JSON. Verify VITE_API_URL points to the NoteNest Express API (not the frontend SPA).`,
      response.status,
      'UNEXPECTED_HTML_RESPONSE',
      undefined,
      endpoint,
    );
  }

  if (!isJsonContentType(contentType)) {
    console.error('[NoteNest API Diagnostic] Unexpected Content-Type', {
      method,
      endpoint,
      status: response.status,
      contentType,
    });
    throw new ApiError(
      `Unexpected response format from ${method} ${endpoint}: expected JSON but received "${contentType || 'unknown'}".`,
      response.status,
      'INVALID_CONTENT_TYPE',
      undefined,
      endpoint,
    );
  }

  try {
    return JSON.parse(bodyText) as T;
  } catch {
    console.error('[NoteNest API Diagnostic] Invalid JSON body', {
      method,
      endpoint,
      status: response.status,
    });
    throw new ApiError(
      `Invalid JSON returned by ${method} ${endpoint}.`,
      response.status,
      'INVALID_JSON',
      undefined,
      endpoint,
    );
  }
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
