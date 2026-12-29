import type { NextFunction, Request, Response } from 'express';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: string[];

  constructor(
    statusCode: number,
    message: string,
    code = 'APP_ERROR',
    details?: string[],
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function validationError(message: string, details?: string[]): AppError {
  return new AppError(400, message, 'VALIDATION_ERROR', details);
}

export function notFoundError(message = 'Note not found'): AppError {
  return new AppError(404, message, 'NOT_FOUND');
}

interface HttpBodyParserError extends Error {
  status?: number;
  type?: string;
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
      ...(err.details && err.details.length > 0 ? { details: err.details } : {}),
    });
    return;
  }

  const parserErr = err as HttpBodyParserError;
  if (parserErr instanceof SyntaxError && parserErr.status === 400) {
    res.status(400).json({
      error: 'Malformed JSON request body',
      code: 'MALFORMED_JSON',
    });
    return;
  }

  if (parserErr?.type === 'entity.too.large') {
    res.status(413).json({
      error: 'Request payload is too large (maximum 256 KB)',
      code: 'PAYLOAD_TOO_LARGE',
    });
    return;
  }

  if (err instanceof Error && err.message.startsWith('CORS:')) {
    res.status(403).json({
      error: 'Origin not allowed by CORS policy',
      code: 'CORS_FORBIDDEN',
    });
    return;
  }

  console.error('[NoteNest API Error]', err);
  res.status(500).json({
    error: 'Internal server error',
    code: 'INTERNAL_SERVER_ERROR',
  });
}
