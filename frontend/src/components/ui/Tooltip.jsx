import React, { useState } from "react";
import "./ui.css";

const Tooltip = ({ text, children }) => {
  const [show, setShow] = useState(false);

  return (
    <span
      className="ui-tooltip-wrapper"
      onMouseEnter={() => setShow(true)}
      onMouseLeave={() => setShow(false)}
    >
      {children}
      {show && <span className="ui-tooltip">{text}</span>}
    </span>
  );
};

export default Tooltip;
