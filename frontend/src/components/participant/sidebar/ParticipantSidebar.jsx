import { NavLink } from "react-router-dom";
import {
    FiLayout,
    FiLogIn,
    FiClock,
    FiCalendar,
    FiPieChart,
    FiDownload,
    FiUser
} from "react-icons/fi";
import "../../moderator/sidebar/sidebar.css";
import "./participant-sidebar.css";

const ParticipantSidebar = () => {
    return (
        <aside className="moderator-sidebar participant-sidebar" aria-label="Participant Navigation">
            {/* BRAND SECTION */}
            <div className="mod-brand-container">
                <h1 className="mod-brand-logo">MEETINSIGHT</h1>
                <div className="mod-role-wrapper">
                    <div className="mod-role-pill">
                        <FiUser className="mod-role-icon" />
                        <span>PARTICIPANT</span>
                    </div>
                </div>
            </div>

            <div className="sidebar-scroll">
                {/* ACCESS */}
                <div className="nav-section">
                    <span className="nav-label">Access</span>
                    <nav className="sidebar-nav">
                        <NavLink to="/participant" end className={({ isActive }) => isActive ? "active" : ""}>
                            <FiLayout /> Dashboard
                        </NavLink>
                        <NavLink to="/participant/join-meeting" className={({ isActive }) => isActive ? "active" : ""}>
                            <FiLogIn /> Join Meeting
                        </NavLink>
                    </nav>
                </div>

                {/* ANALYSIS CENTER */}
                <div className="nav-section">
                    <span className="nav-label">Analysis Center</span>
                    <nav className="sidebar-nav">
                        <NavLink to="/participant/history" className={({ isActive }) => isActive ? "active" : ""}>
                            <FiClock /> Meeting History
                        </NavLink>
                        <NavLink to="/participant/insights" className={({ isActive }) => isActive ? "active" : ""}>
                            <FiPieChart /> AI Insights
                        </NavLink>
                        <NavLink to="/participant/exports" className={({ isActive }) => isActive ? "active" : ""}>
                            <FiDownload /> Exports
                        </NavLink>
                    </nav>
                </div>
            </div>
        </aside>
    );
};

export default ParticipantSidebar;
