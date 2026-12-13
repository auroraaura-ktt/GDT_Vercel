import { useCallback, useEffect, useState } from 'react'

import { apiRequest } from '../lib/api'

export default function RegistrationAdmin({ token }) {
  const [settings, setSettings] = useState({
    method1Enabled: false,
    method2Enabled: false,
    allowAllDomains: false,
  })
  const [audit, setAudit] = useState([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState({ type: '', text: '' })
  const [domainDraft, setDomainDraft] = useState('@miit.edu.mm')

  const loadRegistrationData = useCallback(async () => {
    setLoading(true)
    setMessage({ type: '', text: '' })

    try {
      const [settingsData, auditData] = await Promise.all([
        apiRequest('/auth/registration-settings', {
          headers: { Authorization: `Bearer ${token}` },
        }),
        apiRequest('/auth/registration-audit', {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ])

      setSettings(settingsData.settings || {})
      setDomainDraft(settingsData.settings?.allowedEmailDomain || '@miit.edu.mm')
      setAudit(auditData.audit || [])
    } catch (error) {
      setMessage({ type: 'error', text: error.message || 'Failed to load registration administration.' })
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    loadRegistrationData()
  }, [loadRegistrationData])

  const updateMethod = async (method, enabled) => {
    setMessage({ type: '', text: '' })

    try {
      const data = await apiRequest('/auth/registration-settings', {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify({ [method]: enabled }),
      })
      setSettings(data.settings)
      setMessage({ type: 'success', text: data.message })
    } catch (error) {
      setMessage({ type: 'error', text: error.message || 'Failed to update registration availability.' })
    }

  }

  const updateAllowedDomain = async () => {
    setMessage({ type: '', text: '' })

    try {
      const data = await apiRequest('/auth/registration-settings', {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify({ allowedEmailDomain: domainDraft }),
      })
      setSettings(data.settings)
      setDomainDraft(data.settings.allowedEmailDomain)
      setMessage({ type: 'success', text: data.message })
    } catch (error) {
      setMessage({ type: 'error', text: error.message || 'Failed to update the allowed email domain.' })
    }
  }

  return (
    <section className="registration-admin">
      <div className="registration-admin-header">
        <h2>Registration Administration</h2>
        <p>Control registration availability, email-domain policy, and audit history.</p>
      </div>

      {message.text && <p className={`message message-${message.type}`}>{message.text}</p>}

      <div className="registration-admin-card">
        <h3>Registration Availability</h3>
        <div className="registration-setting-row">
          <div>
            <strong>Method 1 — Verification Code</strong>
            <p>Existing OTP registration workflow.</p>
          </div>

          <button
            type="button"
            className={settings.method1Enabled ? 'admin-status-open' : 'admin-status-closed'}
            onClick={() => updateMethod('method1Enabled', !settings.method1Enabled)}
            disabled={loading}
          >
            {settings.method1Enabled ? 'OPEN — Close' : 'CLOSED — Open'}
          </button>
        </div>

        <div className="registration-setting-row">
          <div>
            <strong>Allow All Email Domains</strong>
            <p>Accept any valid email domain instead of the configured university domain.</p>
          </div>
          <button
            type="button"
            className={settings.allowAllDomains ? 'admin-status-open' : 'admin-status-closed'}
            onClick={() => updateMethod('allowAllDomains', !settings.allowAllDomains)}
            disabled={loading}
          >
            {settings.allowAllDomains ? 'ALL DOMAINS — Disable' : 'DOMAIN RESTRICTED — Enable'}
          </button>
        </div>

        <div className="registration-setting-row">
          <div>
            <strong>Allowed University Email Domain</strong>
            <p>Case-insensitive domain used by both registration methods.</p>
          </div>
          <div className="registration-domain-control">
            <input
              type="text"
              value={domainDraft}
              onChange={(event) => setDomainDraft(event.target.value)}
              placeholder="@miit.edu.mm"
              disabled={loading || settings.allowAllDomains}
            />
            <button
              type="button"
              onClick={updateAllowedDomain}
              disabled={loading || settings.allowAllDomains}
            >
              Save Domain
            </button>
          </div>
        </div>

        <div className="registration-setting-row">
          <div>
            <strong>Method 2 — University Identity Approval</strong>
            <p>Manual identity review with immediate restricted login.</p>
          </div>
          <button
            type="button"
            className={settings.method2Enabled ? 'admin-status-open' : 'admin-status-closed'}
            onClick={() => updateMethod('method2Enabled', !settings.method2Enabled)}
            disabled={loading}
          >
            {settings.method2Enabled ? 'OPEN — Close' : 'CLOSED — Open'}
          </button>
        </div>
      </div>

      <div className="registration-admin-card">
        <h3>Registration Audit History</h3>
        {audit.length === 0 ? (
          <p>No registration audit records.</p>
        ) : (
          <div className="registration-audit-list">
            {audit.map((item) => (
              <div key={item.id} className="registration-audit-row">
                <strong>{item.action}</strong>
                <span>{item.createdAt ? new Date(item.createdAt).toLocaleString() : ''}</span>
                {item.targetUserId && <span>Target: {item.targetUserId}</span>}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
