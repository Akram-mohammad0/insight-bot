import React from "react";
import "./feedback.css";

const EmptyState = ({ title, description, action }) => {
  return (
    <div className="empty-state">
      <div className="empty-graphic">📭</div>
      <h3>{title}</h3>
      <p>{description}</p>
      {action && <div className="empty-action">{action}</div>}
    </div>
  );
};

export default EmptyState;
