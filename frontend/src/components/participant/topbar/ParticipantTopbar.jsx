import { useNavigate } from "react-router-dom";
import { useAuth } from "../../../hooks/useAuth";
import NotificationBell from "../../shared/NotificationBell";
import "../../moderator/topbar/topbar.css"; // Reuse Topbar CSS

const ParticipantTopbar = () => {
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

            <div className="topbar-right">
                <NotificationBell role="participant" />

                {/* User */}
                <div className="topbar-user" onClick={() => navigate("/participant/profile")} style={{ cursor: "pointer" }}>
                    <div className="user-avatar">
                        {user?.name?.charAt(0) || "U"}
                    </div>
                    <span className="user-name">
                        {user?.name || "Participant"}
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

export default ParticipantTopbar;
