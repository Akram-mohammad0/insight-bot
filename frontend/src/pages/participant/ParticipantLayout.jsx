import { Outlet } from "react-router-dom";
import ParticipantSidebar from "../../components/participant/sidebar/ParticipantSidebar";
import ParticipantTopbar from "../../components/participant/topbar/ParticipantTopbar";
import "./participant-layout.css";

const ParticipantLayout = () => {
    return (
        <div className="participant-layout">
            <aside className="participant-sidebar-wrapper">
                <ParticipantSidebar />
            </aside>

            <main className="participant-main">
                <ParticipantTopbar />
                <section className="participant-content">
                    <Outlet />
                </section>
            </main>
        </div>
    );
};

export default ParticipantLayout;
