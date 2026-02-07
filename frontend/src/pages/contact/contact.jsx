import { useState } from "react";
import {
  FiUser,
  FiMail,
  FiMessageSquare,
  FiSend,
  FiCheckCircle,
  FiAlertCircle
} from "react-icons/fi";
import { apiFetch } from "../../services/api";
import "./contact.css";

export default function Contact() {
  const [emailError, setEmailError] = useState("");
  const [status, setStatus] = useState({ type: "", message: "" });
  const [loading, setLoading] = useState(false);

  const validateEmail = (email) => {
    // STRICT: only gmail.com allowed
    return /^[a-z0-9._%+-]+@gmail\.com$/.test(email);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus({ type: "", message: "" });

    const form = e.currentTarget;
    const name = form.elements.name.value.trim();
    const email = form.elements.email.value.trim().toLowerCase();
    const message = form.elements.message.value.trim();

    if (!validateEmail(email)) {
      setEmailError("Please use a valid @gmail.com email address.");
      return;
    }

    setEmailError("");
    setLoading(true);

    try {
      const res = await apiFetch("/auth/contact", {
        method: "POST",
        body: { name, email, message },
      });

      setStatus({ type: "success", message: res.message });
      form.reset();
    } catch (err) {
      console.error("Contact Error:", err);
      setStatus({ type: "error", message: err.message || "Failed to send message. Please try again." });
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="contact-container">
      <section className="contact-card" aria-labelledby="contact-title">

        {/* Header */}
        <header className="contact-header">
          <div className="contact-header-icon">
            <FiMail aria-hidden="true" />
          </div>

          <h2 id="contact-title">Contact MeetInsight</h2>
          <p>
            Have a question, feedback, or partnership idea?
            We’d love to hear from you.
          </p>
        </header>

        {/* Status Messages */}
        {status.message && (
          <div className={`contact-status-banner ${status.type}`}>
            {status.type === "success" ? <FiCheckCircle /> : <FiAlertCircle />}
            <span>{status.message}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} noValidate>

          {/* Name */}
          <div className="contact-field">
            <label htmlFor="name">Name</label>
            <div className="contact-input">
              <FiUser className="input-icon" />
              <input
                id="name"
                name="name"
                type="text"
                placeholder="Your name"
                required
                disabled={loading}
              />
            </div>
          </div>

          {/* Email */}
          <div className="contact-field">
            <label htmlFor="email">Email</label>
            <div className="contact-input">
              <FiMail className="input-icon" />
              <input
                id="email"
                name="email"
                type="email"
                placeholder="yourname@gmail.com"
                required
                disabled={loading}
                aria-invalid={!!emailError}
                aria-describedby={emailError ? "email-error" : undefined}
                onChange={() => setEmailError("")}
              />
            </div>

            {emailError && (
              <span
                id="email-error"
                className="error-text"
                role="alert"
              >
                {emailError}
              </span>
            )}
          </div>

          {/* Message */}
          <div className="contact-field">
            <label htmlFor="message">Message</label>
            <div className="contact-input textarea">
              <FiMessageSquare className="input-icon" />
              <textarea
                id="message"
                name="message"
                placeholder="Tell us what’s on your mind…"
                required
                disabled={loading}
              />
            </div>
          </div>

          {/* Submit */}
          <button type="submit" className="btn primary contact-submit" disabled={loading}>
            {loading ? (
              <span className="sending-spinner" />
            ) : (
              <FiSend />
            )}
            <span>{loading ? "Sending..." : "Send message"}</span>
          </button>
        </form>

        <div className="contact-footer">
          We typically respond within 24 hours.
        </div>

      </section>
    </main>
  );
}
