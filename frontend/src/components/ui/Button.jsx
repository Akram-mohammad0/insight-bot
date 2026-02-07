import React from "react";
import "./ui.css";

const Button = ({
  children,
  variant = "primary",
  size = "md",
  onClick,
  type = "button",
  disabled = false,
}) => {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`ui-btn ${variant} ${size}`}
    >
      {children}
    </button>
  );
};

export default Button;
