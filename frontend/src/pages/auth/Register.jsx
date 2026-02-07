import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiUser, FiMail, FiLock, FiUsers } from "react-icons/fi";
import { Eye, EyeOff } from "lucide-react";

import { registerSchema } from "./auth.schema";
import Button from "../../components/ui/Button";
import { apiFetch } from "../../services/api";

import "./auth.styles.css";

const Register = () => {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "",
  });

  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;

    setErrors({});
    setServerError("");

    try {
      await registerSchema.validate(form, { abortEarly: false });
      setLoading(true);

      await apiFetch("/auth/register", {
        method: "POST",
        body: {
          name: form.name.trim(),
          email: form.email.trim().toLowerCase(),
          password: form.password,
          role: form.role,
        },
      });

      navigate("/login");
    } catch (err) {
      if (err.inner) {
        const fieldErrors = {};
        err.inner.forEach((e) => {
          fieldErrors[e.path] = e.message;
        });
        setErrors(fieldErrors);
      } else {
        setServerError(err.message || "Registration failed");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-container">
      <section className="auth-card" aria-labelledby="register-title">
        {/* Back */}
        <button
          className="back-btn"
          type="button"
          onClick={() => navigate("/")}
        >
          ← Back
        </button>

        {/* HEADER — MATCHES CONTACT & LOGIN */}
        <header className="auth-header">
          <div className="auth-header-icon auth-header-icon--accent">
            <FiUsers aria-hidden="true" />
          </div>

          <h2 id="register-title">Create your account</h2>
          <p>Join MeetInsight and turn meetings into clarity</p>
        </header>

        <form onSubmit={handleSubmit} autoComplete="off" noValidate>
          {/* Autofill decoys */}
          <input type="text" autoComplete="username" hidden />
          <input type="password" autoComplete="current-password" hidden />

          {/* Name */}
          <div className="field">
            <label htmlFor="name">Full name</label>
            <div className="auth-input">
              <FiUser className="input-icon" aria-hidden="true" />
              <input
                id="name"
                name="name"
                value={form.name}
                onChange={handleChange}
                disabled={loading}
                placeholder="Your full name"
              />
            </div>
            {errors.name && <span className="error-text">{errors.name}</span>}
          </div>

          {/* Email */}
          <div className="field">
            <label htmlFor="email">Email address</label>
            <div className="auth-input">
              <FiMail className="input-icon" aria-hidden="true" />
              <input
                id="email"
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                disabled={loading}
                placeholder="you@example.com"
              />
            </div>
            {errors.email && <span className="error-text">{errors.email}</span>}
          </div>

          {/* Role */}
          <div className="field">
            <label htmlFor="role">Role</label>
            <div className="auth-input">
              <FiUsers className="input-icon" aria-hidden="true" />
              <select
                id="role"
                name="role"
                value={form.role}
                onChange={handleChange}
                disabled={loading}
              >
                <option value="">Select role</option>
                <option value="moderator">Moderator</option>
                <option value="participant">Participant</option>
              </select>
            </div>
            {errors.role && <span className="error-text">{errors.role}</span>}
          </div>

          {/* Password */}
          <div className="field">
            <label htmlFor="password">Password</label>
            <div className="auth-input password">
              <FiLock className="input-icon" aria-hidden="true" />
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                name="password"
                value={form.password}
                onChange={handleChange}
                disabled={loading}
                placeholder="Create a password"
              />
              <button
                type="button"
                className="eye-icon"
                onClick={() => setShowPassword((v) => !v)}
                disabled={loading}
                aria-label="Toggle password visibility"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {errors.password && (
              <span className="error-text">{errors.password}</span>
            )}
          </div>

          {serverError && (
            <div className="error-text center">{serverError}</div>
          )}

          <Button type="submit" disabled={loading} full>
            {loading ? "Creating account…" : "Create account"}
          </Button>
        </form>

        <div className="auth-footer">
          <p>
            Already have an account?{" "}
            <span
              className="auth-link"
              onClick={() => navigate("/login")}
            >
              Login
            </span>
          </p>
        </div>
      </section>
    </main>
  );
};

export default Register;
