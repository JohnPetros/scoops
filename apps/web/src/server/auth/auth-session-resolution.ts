import type { Account } from '@scoops/core/identity/domain/entities'
import type { AuthSession, AuthUser } from '@scoops/core/identity/domain/structures'

export type AuthSessionResolution = {
  account: Account | null
  session: AuthSession | null
}

const ABSOLUTE_SESSION_MS = 7 * 24 * 60 * 60 * 1000

export function normalizeAuthSessionResolution(payload: unknown): AuthSessionResolution {
  if (!payload || typeof payload !== 'object') {
    throw new Error('A resposta da sessão de autenticação é inválida.')
  }

  const record = payload as Record<string, unknown>
  const account = isAccount(record.account)
    ? record.account
    : isAccount(record)
      ? record
      : null
  const session = normalizeSession(record.session)

  return { account, session }
}

export function normalizeBetterAuthSession(payload: unknown): AuthSession | null {
  if (!isRecord(payload) || !isRecord(payload.session)) return null

  const session = payload.session
  const user = isAuthUser(payload.user) ? payload.user : session.user
  if (!isAuthUser(user)) return null

  // The server currently returns the normalized shape. Older deployments used
  // Better Auth's `id` and omitted the absolute expiry, so retain that fallback
  // while sessions created before the response-contract change remain valid.
  return (
    normalizeSession({ ...session, user }) ??
    normalizeSession({
      sessionId: session.id,
      user,
      createdAt: session.createdAt,
      expiresAt: session.expiresAt,
      absoluteExpiresAt: isDate(session.createdAt)
        ? new Date(toDate(session.createdAt).getTime() + ABSOLUTE_SESSION_MS)
        : null,
    })
  )
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object'
}

function isAccount(value: unknown): value is Account {
  if (!value || typeof value !== 'object') return false
  const record = value as Record<string, unknown>
  return (
    typeof record.id === 'string' &&
    typeof record.establishmentId === 'string' &&
    typeof record.establishmentName === 'string' &&
    typeof record.name === 'string' &&
    typeof record.email === 'string' &&
    (record.profile === 'manager' || record.profile === 'operator')
  )
}

function normalizeSession(value: unknown): AuthSession | null {
  if (!value || typeof value !== 'object') return null
  const record = value as Record<string, unknown>
  if (
    typeof record.sessionId === 'string' &&
    isDate(record.createdAt) &&
    isDate(record.expiresAt) &&
    isDate(record.absoluteExpiresAt) &&
    isAuthUser(record.user)
  ) {
    return {
      sessionId: record.sessionId,
      user: record.user,
      createdAt: toDate(record.createdAt),
      expiresAt: toDate(record.expiresAt),
      absoluteExpiresAt: toDate(record.absoluteExpiresAt),
    }
  }

  return null
}

function isAuthUser(value: unknown): value is AuthUser {
  if (!value || typeof value !== 'object') return false
  const record = value as Record<string, unknown>
  return typeof record.id === 'string' && typeof record.email === 'string'
}

function isDate(value: unknown): value is Date {
  return (
    value instanceof Date ||
    (typeof value === 'string' && !Number.isNaN(Date.parse(value)))
  )
}

function toDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value)
}
