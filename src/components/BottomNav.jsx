import { Link, useNavigate } from "react-router-dom";
import { FaCommentDots, FaHome, FaSignOutAlt, FaUser } from "react-icons/fa";
import { useAuth } from "../context/useAuth";
import "./BottomNav.css";

export default function BottomNav({ onHome }) {
  const { logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/login");
  }

  return (
    <nav className="bottom-nav" aria-label="Mobile account navigation">
      <button className="nav-item" type="button" onClick={onHome} aria-label="Refresh and go to first feed post">
        <FaHome aria-hidden="true" />
        <span>Home</span>
      </button>
      <Link className="nav-item" to="/profile" aria-label="View profile">
        <FaUser aria-hidden="true" />
        <span>Profile</span>
      </Link>
      <Link className="nav-item" to="/feedback" aria-label="Send feedback">
        <FaCommentDots aria-hidden="true" />
        <span>Feedback</span>
      </Link>
      <button className="nav-item" type="button" onClick={handleLogout}>
        <FaSignOutAlt aria-hidden="true" />
        <span>Logout</span>
      </button>
    </nav>
  );
}