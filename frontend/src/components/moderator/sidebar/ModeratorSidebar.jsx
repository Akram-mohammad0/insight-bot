import { NavLink } from "react-router-dom";
import {
  FiGrid,
  FiPlusSquare,
  FiClock,
  FiPieChart,
  FiDownload,
  FiShield
} from "react-icons/fi";
import "./sidebar.css";

const ModeratorSidebar = () => {
  return (
    <aside className="moderator-sidebar" aria-label="Moderator Navigation">
      {/* BRAND SECTION */}
      <div className="mod-brand-container">
        <h1 className="mod-brand-logo">MEETINSIGHT</h1>
        <div className="mod-role-wrapper">
          <div className="mod-role-pill">
            <FiShield className="mod-role-icon" />
            <span>MODERATOR</span>
          </div>
        </div>
      </div>

      <div className="sidebar-scroll">
        {/* MANAGEMENT */}
        <div className="nav-section">
          <span className="nav-label">Management</span>
          <nav className="sidebar-nav">
            <NavLink to="/moderator" end className={({ isActive }) => isActive ? "active" : ""}>
              <FiGrid /> Dashboard
            </NavLink>
            <NavLink to="/moderator/create-meeting" className={({ isActive }) => isActive ? "active" : ""}>
              <FiPlusSquare /> Create Meeting
            </NavLink>
          </nav>
        </div>

        {/* ANALYSIS */}
        <div className="nav-section">
          <span className="nav-label">Analysis Center</span>
          <nav className="sidebar-nav">
            <NavLink to="/moderator/history" className={({ isActive }) => isActive ? "active" : ""}>
              <FiClock /> Meeting History
            </NavLink>
            <NavLink to="/moderator/insights" className={({ isActive }) => isActive ? "active" : ""}>
              <FiPieChart /> AI Insights
            </NavLink>
            <NavLink to="/moderator/exports" className={({ isActive }) => isActive ? "active" : ""}>
              <FiDownload /> Exports
            </NavLink>
          </nav>
        </div>
      </div>
    </aside>
  );
};

export default ModeratorSidebar;
