import React from "react";
import "./ui.css";

const Loader = ({ size = 40 }) => {
  return (
    <div
      className="ui-loader"
      style={{ width: size, height: size }}
    />
  );
};

export default Loader;
