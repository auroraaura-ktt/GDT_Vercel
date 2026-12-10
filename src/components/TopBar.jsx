import { FaBars } from 'react-icons/fa'

export default function TopBar({ setSidebarOpen }) {
  return (
    <div className="feed-topbar">
      <div className="mobile-feed-brand">
        <img src="/miitLogo.png" alt="" />
        <span>MiitVerse</span>
      </div>

      <button type="button" className="menu-btn" onClick={() => setSidebarOpen(true)} aria-label="Open menu">
        <FaBars />
      </button>

      <div className="feed-topbar-spacer" aria-hidden="true" />
    </div>
  )
}
