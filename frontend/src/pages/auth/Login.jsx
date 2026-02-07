import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiMail, FiLock, FiShield } from "react-icons/fi";
import { Eye, EyeOff } from "lucide-react";

import Button from "../../components/ui/Button";
import { apiFetch } from "../../services/api";
import { useAuth } from "../../hooks/useAuth";

import "./auth.styles.css";

const Login = () => {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [form, setForm] = useState({
    login_email: "",
    login_password: "",
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    setForm({ login_email: "", login_password: "" });
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;

    setError("");

    const email = form.login_email.trim().toLowerCase();
    const password = form.login_password;

    if (!email || !password) {
      setError("Email and password are required");
      return;
    }

    try {
      setLoading(true);

      // ✅ FIX: send object, NOT JSON.stringify
      const data = await apiFetch("/auth/login", {
        method: "POST",
        body: { email, password },
      });

      // 🔥 HARD GUARD — prevents 422 forever
      if (!data || !data.access_token) {
        throw new Error("Login failed: access token missing");
      }

      // ✅ SAVE TOKEN & UPDATE AUTH STATE
      login(data);


      // DEBUG: Log the user data to verify role
      console.log('Login successful. User data:', data.user);
      console.log('User role:', data.user?.role);

      // Redirect based on role
      const userRole = data.user?.role;
      const target = userRole === 'participant' ? "/participant" : "/moderator";

      console.log('Redirecting to:', target);
      navigate(target, { replace: true });
    } catch (err) {
      setError(err.message || "Invalid email or password");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-container">
      <section className="auth-card" aria-labelledby="login-title">
        <button
          type="button"
          className="back-btn"
          onClick={() => navigate("/")}
        >
          ← Back
        </button>

        <header className="auth-header">
          <div className="auth-header-icon auth-header-icon--accent">
            <FiShield />
          </div>

          <h2 id="login-title">Welcome back</h2>
          <p>Securely sign in to continue</p>
        </header>

        <form onSubmit={handleSubmit} noValidate autoComplete="off">
          <div className="field">
            <label htmlFor="login_email">Email</label>
            <div className="auth-input">
              <FiMail className="input-icon" />
              <input
                id="login_email"
                type="email"
                name="login_email"
                value={form.login_email}
                onChange={handleChange}
                disabled={loading}
                placeholder="Enter your email"
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="login_password">Password</label>
            <div className="auth-input password">
              <FiLock className="input-icon" />
              <input
                id="login_password"
                type={showPassword ? "text" : "password"}
                name="login_password"
                value={form.login_password}
                onChange={handleChange}
                disabled={loading}
                placeholder="Enter your password"
              />
              <button
                type="button"
                className="eye-icon"
                onClick={() => setShowPassword((v) => !v)}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <div className="forgot-password">
            <span
              className="auth-link"
              onClick={() => navigate("/forgot-password")}
            >
              Forgot password?
            </span>
          </div>

          {error && <span className="error-text">{error}</span>}

          <Button type="submit" disabled={loading}>
            {loading ? "Logging in…" : "Login"}
          </Button>
        </form>

        <div className="auth-footer">
          <p>
            Don’t have an account?{" "}
            <span
              className="auth-link"
              onClick={() => navigate("/register")}
            >
              Register
            </span>
          </p>
        </div>
      </section>
    </main>
  );
};

export default Login;
