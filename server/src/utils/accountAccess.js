export function normalizeEmail(email) {
  return email?.trim().toLowerCase() || ''
}

export function normalizeRegistrationDomain(domain) {
  const normalizedDomain = String(domain || '')
    .trim()
    .toLowerCase()
    .replace(/^@/, '')

  if (!normalizedDomain) {
    return '@miit.edu.mm'
  }

  return `@${normalizedDomain}`
}

export function isValidRegistrationEmail(
  email,
  allowedDomain = '@miit.edu.mm',
  allowAllDomains = false
) {
  const normalizedEmail = normalizeEmail(email)

  if (allowAllDomains) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
  }

  const normalizedDomain = normalizeRegistrationDomain(allowedDomain)
  return Boolean(normalizedEmail) && normalizedEmail.endsWith(normalizedDomain)
}

export function isPageAccountEmail(email) {
  const normalizedEmail = normalizeEmail(email)

  if (!normalizedEmail) {
    return false
  }

  return normalizedEmail.endsWith('@miitverse.com')
}

export function requiresEmailVerification(email, isPageAccount) {
  return !isPageAccount && isValidRegistrationEmail(email)
}
