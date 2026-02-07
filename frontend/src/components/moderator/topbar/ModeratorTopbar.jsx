import { useNavigate } from "react-router-dom";
import { useAuth } from "../../../hooks/useAuth";
import NotificationBell from "../../shared/NotificationBell";
import "./topbar.css";

const ModeratorTopbar = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const handleSignOut = () => {
    logout();
    navigate("/login");
  };

  return (
    <header className="moderator-topbar" role="banner">
      {/* LEFT — EMPTY ON PURPOSE (SIDEBAR HANDLES NAV) */}
      <div />

      {/* RIGHT — BRAND + USER + SIGN OUT */}
      <div className="topbar-right">
        <NotificationBell role="moderator" />

        {/* User */}
        <div className="topbar-user" onClick={() => navigate("/moderator/profile")} style={{ cursor: "pointer" }}>
          <div className="user-avatar">
            {user?.name?.charAt(0) || "U"}
          </div>
          <span className="user-name">
            {user?.name || "User"}
          </span>
        </div>

        {/* Sign out */}
        <button
          className="signout-btn"
          type="button"
          onClick={handleSignOut}
        >
          Sign out
        </button>
      </div>
    </header>
  );
};

export default ModeratorTopbar;
