export function serializeRegistrationOptions(settings = {}) {
  return {
    method1Enabled: settings.method1Enabled === true,
    method2Enabled: settings.method2Enabled === true,
    allowedEmailDomain: settings.allowedEmailDomain || '@miit.edu.mm',
    allowAllDomains: settings.allowAllDomains === true,
  }
}

export function isRegistrationMethodEnabled(settings, method) {
  if (method === 'method1') {
    return settings?.method1Enabled === true
  }

  if (method === 'method2') {
    return settings?.method2Enabled === true
  }

  return false
}
