import { Outlet } from "react-router-dom";
import ModeratorSidebar from "../../components/moderator/sidebar/ModeratorSidebar";
import ModeratorTopbar from "../../components/moderator/topbar/ModeratorTopbar";
import "./moderator-layout.css";

const ModeratorLayout = () => {
  return (
    <div className="moderator-layout">
      <aside className="moderator-sidebar-wrapper">
        <ModeratorSidebar />
      </aside>

      <main className="moderator-main">
        <ModeratorTopbar />
        <section className="moderator-content">
          <Outlet />
        </section>
      </main>
    </div>
  );
};

export default ModeratorLayout;
