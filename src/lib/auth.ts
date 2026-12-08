const TOKEN_KEY = 'agencia_token'

interface JwtClaims {
  employee_id: number
  is_admin: boolean
  exp: number
  role: string
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token)
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY)
}

function decodeClaims(token: string): JwtClaims | null {
  try {
    const payload = token.split('.')[1]
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'))
    return JSON.parse(json)
  } catch {
    return null
  }
}

/** Sessão atual (null se não há token ou se ele já expirou). */
export function getSession(): JwtClaims | null {
  const token = getToken()
  if (!token) return null
  const claims = decodeClaims(token)
  if (!claims || claims.exp * 1000 < Date.now()) return null
  return claims
}

export function isAuthenticated(): boolean {
  return getSession() !== null
}

export function isAdmin(): boolean {
  return getSession()?.is_admin ?? false
}

export function logout() {
  clearToken()
  window.location.href = '/login'
}
