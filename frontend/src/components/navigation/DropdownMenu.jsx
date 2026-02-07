import React from "react";
import { Link } from "react-router-dom";
import "./navbar.css";

const DropdownMenu = ({ close }) => {
  return (
    <div className="dropdown-menu" onMouseLeave={close}>
      <Link to="/" onClick={close}>Home</Link>
      <Link to="/login" onClick={close}>Login</Link>
      <Link to="/register" onClick={close}>Register</Link>
      <Link to="/about" onClick={close}>About Us</Link>
      <Link to="/contact" onClick={close}>Contact</Link>
    </div>
  );
};

export default DropdownMenu;
