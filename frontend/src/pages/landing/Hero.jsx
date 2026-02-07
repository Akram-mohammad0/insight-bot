import React from "react";
import { useNavigate } from "react-router-dom";

const Hero = () => {
  const navigate = useNavigate();

  return (
    <section className="hero-section">
      <div className="hero-content">

        {/* SYSTEM CONTEXT */}
        <div className="hero-label">
          AI-powered · Anonymous · Real-time
        </div>

        {/* CORE VALUE */}
        <h1 className="hero-title">
          ANONYMOUS MEETING
          <span>TRANSCRIPTION & INSIGHT BOT</span>
        </h1>

        {/* PRODUCT DESCRIPTION */}
        <p className="hero-description">
          An Anonymous Meeting Transcription and Insight Bot that captures meeting discussions and produces structured summaries, key decisions, and actionable insights while preserving participant anonymity.
        </p>

        {/* PRIMARY ACTIONS */}
        <div className="hero-cta">
          <button
            className="btn primary"
            onClick={() => navigate("/register")}
          >
            Start a live meeting
          </button>

          <button
            className="btn ghost"
            onClick={() => navigate("/login")}
          >
            Sign in
          </button>
        </div>

      </div>
    </section>
  );
};

export default Hero;
