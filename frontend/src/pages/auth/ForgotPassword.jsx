import { useState } from "react";
import { useNavigate } from "react-router-dom";

import Button from "../../components/ui/Button";
import { apiFetch } from "../../services/api";

import "./auth.styles.css";

const ForgotPassword = () => {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;

    setError("");
    setSuccess("");

    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail) {
      setError("Email is required");
      return;
    }

    try {
      setLoading(true);

      await apiFetch("/auth/forgot-password", {
        method: "POST",
        body: { email: normalizedEmail },
      });

      // IMPORTANT: same message whether email exists or not
      setSuccess(
        "If an account exists for this email, a password reset link has been sent."
      );
      setEmail("");
    } catch (err) {
      // Still show generic error to avoid user enumeration
      setError("Something went wrong. Please try again later.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        <button
          type="button"
          className="back-btn"
          onClick={() => navigate("/login")}
        >
          ← Back to login
        </button>

        <h2>Reset your password</h2>
        <p>Enter your email and we’ll send you a reset link</p>

        <form onSubmit={handleSubmit} autoComplete="off" noValidate>
          <input
            type="email"
            placeholder="Enter your email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="off"
            disabled={loading}
          />

          {error && <span className="error-text">{error}</span>}
          {success && <span className="success-text">{success}</span>}

          <Button type="submit" disabled={loading}>
            {loading ? "Sending…" : "Send reset link"}
          </Button>
        </form>
      </div>
    </div>
  );
};

export default ForgotPassword;
