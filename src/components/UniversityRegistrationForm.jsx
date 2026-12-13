import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { useAuth } from '../context/useAuth'

function validatePassword(password) {
  const checks = {
    isLengthValid: password.length >= 8,
    hasUpperCase: /[A-Z]/.test(password),
    hasLowerCase: /[a-z]/.test(password),
    hasNumber: /[0-9]/.test(password),
    hasSpecialChar: /[^A-Za-z0-9]/.test(password),
  }

  return {
    ...checks,
    isValid: Object.values(checks).every(Boolean),
  }
}

function validateEmail(
  email,
  allowedEmailDomain = '@miit.edu.mm',
  allowAllDomains = false
) {
  const normalizedEmail = email.trim().toLowerCase()
  const normalizedDomain = String(allowedEmailDomain || '@miit.edu.mm')
    .trim()
    .toLowerCase()
    .replace(/^@/, '')
  if (!normalizedEmail) return ''

  if (allowAllDomains) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
      ? ''
      : 'Enter a valid email address.'
  }

  return normalizedEmail.endsWith(`@${normalizedDomain}`)
    ? ''
    : `Only @${normalizedDomain} email addresses are allowed for registration.`
}

export default function UniversityRegistrationForm({
  allowedEmailDomain = '@miit.edu.mm',
  allowAllDomains = false,
}) {
  const navigate = useNavigate()
  const { registerUniversityIdentity } = useAuth()
  const [form, setForm] = useState({
    fullName: '',
    studentId: '',
    email: '',
    password: '',
  })
  const [passwordValidation, setPasswordValidation] = useState(validatePassword(''))
  const [emailValidationMessage, setEmailValidationMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setLoading(true)

    const emailMessage = validateEmail(
      form.email,
      allowedEmailDomain,
      allowAllDomains
    )
    if (emailMessage) {
      setEmailValidationMessage(emailMessage)
      setError(emailMessage)
      setLoading(false)
      return
    }

    if (!passwordValidation.isValid) {
      setError('Password must contain: uppercase letter, lowercase letter, number, special symbol, and be at least 8 characters')
      setLoading(false)
      return
    }

    try {
      await registerUniversityIdentity(form)
      navigate('/feed', { replace: true })
    } catch (err) {
      setError(err.message || 'University identity registration failed.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <h3 style={{ textAlign: 'center', marginBottom: '20px' }}>
        University Identity Approval
      </h3>

      <div className="input-group">
        <label>Full Name</label>
        <input
          type="text"
          placeholder="Enter your full name"
          value={form.fullName}
          onChange={(event) => setForm({ ...form, fullName: event.target.value })}
          required
          disabled={loading}
        />
      </div>

      <div className="input-group">
        <label>Student ID</label>
        <input
          type="text"
          placeholder="Enter your university student ID"
          value={form.studentId}
          onChange={(event) => setForm({ ...form, studentId: event.target.value })}
          required
          disabled={loading}
        />
      </div>

      <div className="input-group">
        <label>University Email</label>
        <input
          type="email"
          placeholder="student@miit.edu.mm"
          value={form.email}
          onChange={(event) => {
            const nextEmail = event.target.value
            setForm({ ...form, email: nextEmail })
            setEmailValidationMessage(
              validateEmail(nextEmail, allowedEmailDomain, allowAllDomains)
            )
            setError('')
          }}
          required
          disabled={loading}
        />
        {emailValidationMessage && (
          <p style={{ color: '#ff6b6b', fontSize: '12px', marginTop: '8px' }}>
            {emailValidationMessage}
          </p>
        )}
      </div>

      <div className="input-group">
        <label>Password</label>
        <input
          type="password"
          placeholder="Create a strong password"
          value={form.password}
          onChange={(event) => {
            setForm({ ...form, password: event.target.value })
            setPasswordValidation(validatePassword(event.target.value))
          }}
          required
          disabled={loading}
        />
      </div>

      {form.password && (
        <div className="password-validation">
          {[
            ['isLengthValid', 'At least 8 characters'],
            ['hasUpperCase', 'One uppercase letter (A-Z)'],
            ['hasLowerCase', 'One lowercase letter (a-z)'],
            ['hasNumber', 'One number (0-9)'],
            ['hasSpecialChar', 'One special symbol (!@#$%^&*)'],
          ].map(([key, label]) => (
            <div key={key} className={`validation-item ${passwordValidation[key] ? 'valid' : 'invalid'}`}>
              <span className="check-icon">{passwordValidation[key] ? '✓' : '✗'}</span>
              {label}
            </div>
          ))}
        </div>
      )}

      {error && (
        <p style={{ color: '#ff6b6b', fontSize: '14px', marginBottom: '16px', textAlign: 'center' }}>
          {error}
        </p>
      )}

      <button type="submit" className="auth-btn" disabled={loading || !passwordValidation.isValid}>
        {loading && <span className="button-spinner" aria-hidden="true" />}
        {loading ? 'Submitting application...' : 'Submit University Identity Application'}
      </button>
    </form>
  )
}
