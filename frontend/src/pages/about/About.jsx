import {
  FiShield,
  FiMic,
  FiBarChart2,
  FiZap
} from "react-icons/fi";

import "./about.css";

export default function About() {
  return (
    <main className="about-container">
      <section className="about-card" aria-labelledby="about-title">

        {/* Header */}
<header className="about-header">
  <div className="about-header-icons">
    <FiShield aria-hidden />
    <FiMic aria-hidden />
    <FiBarChart2 aria-hidden />
    <FiZap aria-hidden />
  </div>

  <h1 id="about-title">About MeetInsight</h1>
  <p className="about-subtitle">
    Turning conversations into clarity — without compromising privacy.
  </p>
</header>


        {/* Content */}
        <section className="about-content">
          <p>
            <strong>MeetInsight</strong> is an AI-powered platform built to help
            teams capture, analyze, and extract meaningful insights from meetings
            while maintaining strict privacy standards.
          </p>

          <p>
            Our system securely transcribes conversations, identifies key
            discussion points, and generates actionable summaries — enabling
            better decisions, accountability, and alignment.
          </p>

          <h2>Why MeetInsight</h2>

          <ul className="about-features">
            <li>
              <FiShield className="feature-icon" aria-hidden="true" />
              <div>
                <span className="feature-title">Privacy-first by design</span>
                <span className="feature-desc">
                  Anonymous meeting analysis with no individual profiling.
                </span>
              </div>
            </li>

            <li>
              <FiMic className="feature-icon" aria-hidden="true" />
              <div>
                <span className="feature-title">Intelligent transcription</span>
                <span className="feature-desc">
                  Accurate speech recognition with contextual understanding.
                </span>
              </div>
            </li>

            <li>
              <FiBarChart2 className="feature-icon" aria-hidden="true" />
              <div>
                <span className="feature-title">Actionable insights</span>
                <span className="feature-desc">
                  AI-generated summaries that surface what actually matters.
                </span>
              </div>
            </li>

            <li>
              <FiZap className="feature-icon" aria-hidden="true" />
              <div>
                <span className="feature-title">Fast and lightweight</span>
                <span className="feature-desc">
                  Built to be secure, efficient, and easy to adopt.
                </span>
              </div>
            </li>
          </ul>

          <p className="about-audience">
            Built for teams, educators, and organizations who want insight
            without intrusion — and clarity without complexity.
          </p>
        </section>

      </section>
    </main>
  );
}
