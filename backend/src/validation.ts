import {
  DEFAULT_COLOUR,
  MAX_CONTENT_LENGTH,
  MAX_TAG_LENGTH,
  MAX_TAGS,
  MAX_TITLE_LENGTH,
} from './config';
import { validationError } from './errors';
import type { CreateNoteInput, UpdateNoteInput } from './types';

const HEX_COLOUR_REGEX = /^#[0-9a-fA-F]{6}$/;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validateTitle(raw: unknown, errors: string[]): string | undefined {
  if (typeof raw !== 'string') {
    errors.push('title must be a non-empty string');
    return undefined;
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    errors.push('title is required and cannot be empty');
    return undefined;
  }
  if (trimmed.length > MAX_TITLE_LENGTH) {
    errors.push(`title must be at most ${MAX_TITLE_LENGTH} characters`);
    return undefined;
  }
  return trimmed;
}

function validateContent(raw: unknown, errors: string[]): string | undefined {
  if (typeof raw !== 'string') {
    errors.push('content must be a string');
    return undefined;
  }
  if (raw.length > MAX_CONTENT_LENGTH) {
    errors.push(`content must be at most ${MAX_CONTENT_LENGTH} characters`);
    return undefined;
  }
  return raw;
}

function validateTags(raw: unknown, errors: string[]): string[] | undefined {
  if (!Array.isArray(raw)) {
    errors.push('tags must be an array of strings');
    return undefined;
  }
  if (raw.length > MAX_TAGS) {
    errors.push(`tags cannot contain more than ${MAX_TAGS} items`);
    return undefined;
  }

  const seen = new Set<string>();
  const normalized: string[] = [];

  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (typeof item !== 'string') {
      errors.push(`tags[${i}] must be a string`);
      continue;
    }
    const clean = item.trim().toLowerCase();
    if (clean.length === 0) {
      errors.push(`tags[${i}] cannot be empty`);
      continue;
    }
    if (clean.length > MAX_TAG_LENGTH) {
      errors.push(`tags[${i}] must be at most ${MAX_TAG_LENGTH} characters`);
      continue;
    }
    if (!seen.has(clean)) {
      seen.add(clean);
      normalized.push(clean);
    }
  }

  return normalized;
}

function validateColour(raw: unknown, errors: string[]): string | undefined {
  if (typeof raw !== 'string') {
    errors.push('colour must be a valid 6-digit hex string (e.g. #fef9c3)');
    return undefined;
  }
  const trimmed = raw.trim().toLowerCase();
  if (!HEX_COLOUR_REGEX.test(trimmed)) {
    errors.push('colour must be a valid 6-digit hex string (e.g. #fef9c3)');
    return undefined;
  }
  return trimmed;
}

function validatePinned(raw: unknown, errors: string[]): boolean | undefined {
  if (typeof raw !== 'boolean') {
    errors.push('pinned must be a boolean');
    return undefined;
  }
  return raw;
}

export function validateNoteId(rawId: unknown): string {
  if (typeof rawId !== 'string') {
    throw validationError('Invalid note ID');
  }
  const trimmed = rawId.trim();
  if (trimmed.length === 0 || trimmed.length > 128 || /[\u0000-\u001f\u007f]/.test(trimmed)) {
    throw validationError('Invalid note ID');
  }
  return trimmed;
}

export function validateCreateNote(body: unknown): CreateNoteInput {
  if (!isPlainObject(body)) {
    throw validationError('Request body must be a JSON object');
  }

  const errors: string[] = [];

  const title = validateTitle(body.title, errors);
  const content =
    body.content === undefined ? '' : validateContent(body.content, errors);
  const tags = body.tags === undefined ? [] : validateTags(body.tags, errors);
  const colour =
    body.colour === undefined ? DEFAULT_COLOUR : validateColour(body.colour, errors);
  const pinned =
    body.pinned === undefined ? false : validatePinned(body.pinned, errors);

  if (errors.length > 0) {
    throw validationError(errors[0], errors);
  }

  return {
    title: title as string,
    content: content as string,
    tags: tags as string[],
    colour: colour as string,
    pinned: pinned as boolean,
  };
}

export function validateUpdateNote(body: unknown): UpdateNoteInput {
  if (!isPlainObject(body)) {
    throw validationError('Request body must be a JSON object');
  }

  const errors: string[] = [];
  const update: UpdateNoteInput = {};
  let hasUpdatableField = false;

  if (Object.prototype.hasOwnProperty.call(body, 'title')) {
    hasUpdatableField = true;
    const title = validateTitle(body.title, errors);
    if (title !== undefined) {
      update.title = title;
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, 'content')) {
    hasUpdatableField = true;
    const content = validateContent(body.content, errors);
    if (content !== undefined) {
      update.content = content;
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, 'tags')) {
    hasUpdatableField = true;
    const tags = validateTags(body.tags, errors);
    if (tags !== undefined) {
      update.tags = tags;
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, 'colour')) {
    hasUpdatableField = true;
    const colour = validateColour(body.colour, errors);
    if (colour !== undefined) {
      update.colour = colour;
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, 'pinned')) {
    hasUpdatableField = true;
    const pinned = validatePinned(body.pinned, errors);
    if (pinned !== undefined) {
      update.pinned = pinned;
    }
  }

  if (!hasUpdatableField) {
    throw validationError(
      'At least one updatable field (title, content, tags, colour, pinned) is required',
    );
  }

  if (errors.length > 0) {
    throw validationError(errors[0], errors);
  }

  return update;
}
