import {cookies} from 'next/headers'

export const SESSION_COOKIE_NAME = 'sitoko_session'
const SESSION_DURATION_MS = 1000 * 60 * 60 * 24 * 7 // 7 days

export interface SessionPayload {
  username: string
  exp: number
}

function getSessionSecret(): string {
  return (
    process.env.SITOKO_SESSION_SECRET ||
    process.env.SUPABASE_SECRET_KEY ||
    'sitoko-dev-fallback-secret-change-me'
  )
}

// export function getAdminCredentials(): {username: string; password: string} {
//   return {
//     username: process.env.SITOKO_ADMIN_USERNAME || 'admin',
//     password: process.env.SITOKO_ADMIN_PASSWORD || 'sitoko123',
//   }
// }
export function getAdminCredentials(): {username: string; password: string} {
  const username = process.env.SITOKO_ADMIN_USERNAME
  const password = process.env.SITOKO_ADMIN_PASSWORD

  if (!username || !password) {
    throw new Error('SITOKO_ADMIN_USERNAME dan SITOKO_ADMIN_PASSWORD wajib diisi di .env')
  }

  return {username, password}
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(input: string): Uint8Array | null {
  try {
    const base64 = input.replace(/-/g, '+').replace(/_/g, '/')
    const padLen = (4 - (base64.length % 4)) % 4
    const padded = base64 + '='.repeat(padLen)
    const binary = atob(padded)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i)
    }
    return bytes
  } catch {
    return null
  }
}

async function signValue(data: string, secret: string): Promise<string> {
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    {name: 'HMAC', hash: 'SHA-256'},
    false,
    ['sign'],
  )
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(data))
  return toBase64Url(new Uint8Array(sig))
}

function timingSafeEqualString(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  }
  return diff === 0
}

export async function createSessionToken(username: string): Promise<string> {
  const payload: SessionPayload = {
    username,
    exp: Date.now() + SESSION_DURATION_MS,
  }
  const encodedPayload = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)))
  const signature = await signValue(encodedPayload, getSessionSecret())
  return `${encodedPayload}.${signature}`
}

export async function verifySessionToken(
  token: string | undefined | null,
): Promise<SessionPayload | null> {
  if (!token || !token.includes('.')) return null
  const [encodedPayload, providedSig] = token.split('.')
  if (!encodedPayload || !providedSig) return null

  const expectedSig = await signValue(encodedPayload, getSessionSecret())
  if (!timingSafeEqualString(providedSig, expectedSig)) {
    return null
  }

  const decodedBytes = fromBase64Url(encodedPayload)
  if (!decodedBytes) return null

  try {
    const parsed = JSON.parse(new TextDecoder().decode(decodedBytes)) as SessionPayload
    if (!parsed || typeof parsed.username !== 'string' || typeof parsed.exp !== 'number') {
      return null
    }
    if (Date.now() > parsed.exp) {
      return null
    }
    return parsed
  } catch {
    return null
  }
}

export function verifyLoginCredentials(username: string, password: string): boolean {
  const expected = getAdminCredentials()
  return (
    timingSafeEqualString(username.trim(), expected.username) &&
    timingSafeEqualString(password, expected.password)
  )
}

export async function getServerSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies()
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value
  return verifySessionToken(token)
}
