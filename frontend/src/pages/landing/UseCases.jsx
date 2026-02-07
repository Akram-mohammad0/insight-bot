import React from "react";
import { Activity, Users, BarChart3 } from "lucide-react";

const USE_CASES = [
  {
    icon: Activity,
    title: "Startup Standups",
    desc: "Automatically surface decisions, blockers, and follow-ups in fast-moving teams without tracking individual speakers."
  },
  {
    icon: Users,
    title: "Client Meetings",
    desc: "Capture requirements, objections, and feedback in real time while keeping participants anonymous."
  },
  {
    icon: BarChart3,
    title: "Team Retrospectives",
    desc: "Generate unbiased summaries and recurring patterns from open discussions without personal attribution."
  }
];

const UseCases = () => {
  return (
    <section className="usecases-section">
      <div className="usecases-header">
        <h2 className="usecases-title">Where MeetInsight Fits</h2>
        <p className="usecases-subtitle">
          Designed for conversations where clarity is needed without personal exposure.
        </p>
      </div>

      <div className="usecases-grid">
        {USE_CASES.map((usecase, index) => {
          const Icon = usecase.icon;

          return (
            <div className="usecase-item" key={index}>
              <div className="usecase-icon">
                <Icon size={18} strokeWidth={1.6} />
              </div>

              <div className="usecase-body">
                <h3 className="usecase-title">{usecase.title}</h3>
                <p className="usecase-desc">{usecase.desc}</p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

export default UseCases;
