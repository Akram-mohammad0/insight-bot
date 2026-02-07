import { useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";

const JoinRedirect = () => {
    const { meetingId } = useParams();
    const navigate = useNavigate();
    const { user, loading } = useAuth();

    useEffect(() => {
        if (loading) return;

        if (!user) {
            // Not logged in -> Go to login, then redirect back here logic? 
            // Simplified: Go to login. The user will have to manually join after.
            // Or better: Pass ?redirect=...
            navigate(`/login`);
            return;
        }

        if (user.role === "moderator") {
            navigate(`/moderator/live/${meetingId}`);
        } else {
            // Participant
            // Directly go to live meeting. 
            // The LiveMeeting component handles "joining" logic (backend check).
            navigate(`/participant/live/${meetingId}`);
        }

    }, [user, loading, meetingId, navigate]);

    return (
        <div style={{
            height: "100vh",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "#0b0f14",
            color: "#fff"
        }}>
            Redirecting...
        </div>
    );
};

export default JoinRedirect;
