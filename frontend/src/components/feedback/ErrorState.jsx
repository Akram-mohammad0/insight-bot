import React from "react";
import "./feedback.css";

const ErrorState = ({ title = "Something went wrong", message }) => {
  return (
    <div className="error-state">
      <div className="error-icon">⚠️</div>
      <h3>{title}</h3>
      <p>{message || "We couldn’t process your request. Please try again."}</p>
    </div>
  );
};

export default ErrorState;
