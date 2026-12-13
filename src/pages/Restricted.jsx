import { Navigate, useNavigate } from 'react-router-dom'

import { useAuth } from '../context/useAuth'

export default function Restricted() {
  const navigate = useNavigate()
  const { isAuthenticated, user, logout, ready } = useAuth()

  if (!ready) return null
  if (!isAuthenticated) return <Navigate to="/login" replace />
  if (user?.reviewStatus !== 'REJECTED') return <Navigate to="/feed" replace />

  return (
    <div className="auth-wrapper">
      <div className="form-section" style={{ width: '100%' }}>
        <div className="auth-container" style={{ maxWidth: '560px' }}>
          <h2>University Identity Application Rejected</h2>
          <p style={{ textAlign: 'center', color: '#8892b0', marginBottom: '20px' }}>
            Your account remains available for restricted status and appeal access, but normal platform
            permissions have been revoked.
          </p>
          {user?.rejectionReason && (
            <div style={{
              padding: '16px',
              borderRadius: '10px',
              border: '1px solid rgba(255, 107, 107, 0.5)',
              background: 'rgba(255, 107, 107, 0.08)',
              marginBottom: '20px',
            }}>
              <strong>Rejection information</strong>
              <p style={{ margin: '8px 0 0' }}>{user.rejectionReason}</p>
            </div>
          )}
          <button
            type="button"
            className="auth-btn"
            onClick={() => {
              logout()
              navigate('/login', { replace: true })
            }}
          >
            Log out
          </button>
        </div>
      </div>
    </div>
  )
}
