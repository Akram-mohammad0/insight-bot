import { Routes, Route, Navigate, Outlet } from "react-router-dom";

/* ================= GLOBAL ================= */
import Navbar from "../components/navigation/Navbar";

/* ================= PUBLIC ================= */
import Landing from "../pages/landing/Landing";
import About from "../pages/about/About";
import Contact from "../pages/contact/contact";
import JoinRedirect from "../pages/public/JoinRedirect";

/* ================= AUTH ================= */
import Login from "../pages/auth/Login";
import Register from "../pages/auth/Register";
import ForgotPassword from "../pages/auth/ForgotPassword";
import ResetPassword from "../pages/auth/ResetPassword";
import ProfilePage from "../pages/auth/ProfilePage";

/* ================= MODERATOR ================= */
import ModeratorLayout from "../pages/moderator/ModeratorLayout";
import ModeratorDashboard from "../pages/moderator/dashboard/ModeratorDashboard";
import CreateMeeting from "../pages/moderator/meetings/CreateMeeting";
import ModeratorLiveMeeting from "../pages/moderator/meetings/live/LiveMeeting";
import MeetingHistory from "../pages/moderator/meetings/MeetingHistory";
import InsightsOverview from "../pages/moderator/insights/InsightsOverview";
import ExportCenter from "../pages/moderator/exports/ExportCenter";
import ModeratorAnalytics from "../pages/moderator/analytics/ModeratorAnalytics";

/* ================= PARTICIPANT ================= */
import ParticipantLayout from "../pages/participant/ParticipantLayout";
import ParticipantDashboard from "../pages/participant/dashboard/ParticipantDashboard";
import JoinMeeting from "../pages/participant/meetings/JoinMeeting";
import ParticipantHistory from "../pages/participant/history/ParticipantHistory";
import ParticipantInsights from "../pages/participant/insights/ParticipantInsights";
import ParticipantExports from "../pages/participant/exports/ParticipantExports";

/* ================= AUTH HOOK ================= */
import { useAuth } from "../hooks/useAuth";

/* =================================================
   PROTECTED ROUTE (ROLE BASED)
================================================= */
const ProtectedRoute = ({ role }) => {
  const { user, loading } = useAuth();

  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;

  if (role && user.role !== role) {
    if (role === 'moderator' && user.role === 'participant') return <Navigate to="/participant" replace />;
    if (role === 'participant' && user.role === 'moderator') return <Navigate to="/moderator" replace />;
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
};

/* =================================================
   PUBLIC NAVBAR LAYOUT
================================================= */
const NavbarLayout = () => (
  <>
    <Navbar />
    <Outlet />
  </>
);

/* =================================================
   AUTH-ONLY ROUTE (BLOCK LOGGED-IN USERS)
================================================= */
const AuthOnlyRoute = () => {
  const { user, loading } = useAuth();

  if (loading) return null;
  if (user) {
    if (user.role === 'moderator') return <Navigate to="/moderator" replace />;
    return <Navigate to="/participant" replace />;
  }

  return <Outlet />;
};

/* =================================================
   APP ROUTES
================================================= */
export default function AppRoutes() {
  return (
    <Routes>

      {/* ===== PUBLIC (WITH NAVBAR) ===== */}
      <Route element={<NavbarLayout />}>
        <Route path="/" element={<Landing />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/join/:meetingId" element={<JoinRedirect />} />
      </Route>

      {/* ===== AUTH (NO NAVBAR) ===== */}
      <Route element={<AuthOnlyRoute />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
      </Route>

      {/* ===== MODERATOR (PROTECTED) ===== */}
      <Route element={<ProtectedRoute role="moderator" />}>
        {/* FULLSCREEN TOOLS */}
        <Route path="/moderator/live/:meetingId" element={<ModeratorLiveMeeting />} />

        {/* DASHBOARD TOOLS */}
        <Route path="/moderator" element={<ModeratorLayout />}>
          <Route index element={<ModeratorDashboard />} />
          <Route path="create-meeting" element={<CreateMeeting />} />
          <Route path="history" element={<MeetingHistory />} />
          <Route path="insights" element={<InsightsOverview />} />
          <Route path="insights/:meetingId" element={<InsightsOverview />} />
          <Route path="analytics/:meetingId" element={<ModeratorAnalytics />} />
          <Route path="exports" element={<ExportCenter />} />
          <Route path="profile" element={<ProfilePage />} />
        </Route>
      </Route>

      {/* ===== PARTICIPANT (PROTECTED) ===== */}
      <Route element={<ProtectedRoute role="participant" />}>
        {/* FULLSCREEN TOOLS */}
        <Route path="/participant/live/:meetingId" element={<ModeratorLiveMeeting />} />

        {/* DASHBOARD TOOLS */}
        <Route path="/participant" element={<ParticipantLayout />}>
          <Route index element={<ParticipantDashboard />} />
          <Route path="join-meeting" element={<JoinMeeting />} />
          <Route path="history" element={<ParticipantHistory />} />
          <Route path="insights" element={<ParticipantInsights />} />
          <Route path="insights/:meetingId" element={<ParticipantInsights />} />
          <Route path="exports" element={<ParticipantExports />} />
          <Route path="profile" element={<ProfilePage />} />
        </Route>
      </Route>

      {/* ===== FALLBACK ===== */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
