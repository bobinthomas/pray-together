/** Answers and checked input. */

export class HttpError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string) {
    super(code)
    this.status = status
    this.code = code
  }
}

export const notFound = () => new HttpError(404, 'not_found')
export const forbidden = () => new HttpError(403, 'forbidden')
/** 422 also tells the phone that sending the same thing again is of no use. */
export const invalid = (field: string) => new HttpError(422, `invalid_${field}`)

export function json(body: unknown, status = 200, headers?: HeadersInit): Response {
  const response = Response.json(body, { status, headers })
  response.headers.set('Cache-Control', 'no-store')
  return response
}

export const done = () => new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } })

const MAX_BODY = 10_000

export type Body = Record<string, unknown>

export async function readBody(request: Request): Promise<Body> {
  const text = await request.text()
  if (text.length > MAX_BODY) throw new HttpError(413, 'too_large')
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    throw invalid('body')
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw invalid('body')
  return value as Body
}

/** Text without spaces around it. Null when it is missing or empty. */
export function optionalText(body: Body, field: string, max: number): string | null {
  const value = body[field] ?? ''
  if (typeof value !== 'string') throw invalid(field)
  const text = value.trim()
  if (text.length > max) throw invalid(field)
  return text || null
}

export function text(body: Body, field: string, max: number): string {
  const value = optionalText(body, field, max)
  if (!value) throw invalid(field)
  return value
}

export function oneOf<T extends string>(value: unknown, options: readonly T[], field: string): T {
  if (!options.includes(value as T)) throw invalid(field)
  return value as T
}

export function bool(body: Body, field: string): boolean {
  if (typeof body[field] !== 'boolean') throw invalid(field)
  return body[field]
}
