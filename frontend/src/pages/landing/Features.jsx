import React from "react";
import { Mic, Sparkles, ShieldCheck } from "lucide-react";

const FEATURES = [
  {
    icon: Mic,
    title: "Live Transcription",
    desc: "Speech is converted into accurate text continuously as the meeting progresses."
  },
  {
    icon: Sparkles,
    title: "AI-Generated Insights",
    desc: "Decisions, risks, and action items are detected automatically without manual review."
  },
  {
    icon: ShieldCheck,
    title: "Privacy by Design",
    desc: "All processing is anonymous. No identities, recordings, or speaker attribution."
  }
];

const Features = () => {
  return (
    <section className="features-section">
      <div className="features-header">
        <h2 className="features-title">Why MeetInsight?</h2>
        <p className="features-subtitle">
          Built to analyze live conversations without compromising privacy or workflow.
        </p>
      </div>

      <div className="features-grid">
        {FEATURES.map((feature, index) => {
          const Icon = feature.icon;

          return (
            <div className="feature-item" key={index}>
              <div className="feature-icon">
                <Icon size={18} strokeWidth={1.6} />
              </div>

              <h3 className="feature-title">{feature.title}</h3>
              <p className="feature-desc">{feature.desc}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
};

export default Features;
