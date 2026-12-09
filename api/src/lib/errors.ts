/** An error that is safe to show to the caller. */
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public extra?: Record<string, unknown>,
  ) {
    super(message);
  }
}

export const badRequest = (m: string) => new HttpError(400, m);
export const unauthorized = (m = 'Please sign in again.') => new HttpError(401, m);
export const notFound = (m = 'Not found') => new HttpError(404, m);
export const conflict = (m: string, extra?: Record<string, unknown>) =>
  new HttpError(409, m, extra);
export const badGateway = (m: string) => new HttpError(502, m);

/** Thrown by repositories when an email is already registered / already in the campaign. */
export class DuplicateError extends Error {}
