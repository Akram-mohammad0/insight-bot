import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import "./navbar.css";

export default function Navbar() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () =>
      document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const go = (path) => {
    setOpen(false);
    navigate(path);
  };

  return (
    <nav className="navbar" role="navigation">
      <div>

        {/* Wordmark */}
        <span className="logo-text">MeetInsight</span>
      </div>

      {/* RIGHT SIDE */}
      <div className="nav-right">
        <button onClick={() => go("/register")}>
          CREATE ACCOUNT
        </button>

        <button onClick={() => go("/login")}>
          SIGN IN
        </button>

        <button onClick={() => go("/about")}>
          ABOUT
        </button>

        {/* MENU */}
        <div
          ref={menuRef}
          className={`menu-wrapper ${open ? "open" : ""}`}
        >
          <button
            className={`menu-toggle ${open ? "open" : ""}`}
            onClick={() => setOpen((v) => !v)}
            aria-label="Open menu"
            aria-expanded={open}
          />

          <div className="dropdown" role="menu">
            <span role="menuitem" onClick={() => go("/")}>
              HOME
            </span>
            <span role="menuitem" onClick={() => go("/register")}>
              CREATE ACCOUNT
            </span>
            <span role="menuitem" onClick={() => go("/login")}>
              SIGN IN
            </span>
            <span role="menuitem" onClick={() => go("/about")}>
              ABOUT
            </span>
            <span role="menuitem" onClick={() => go("/contact")}>
              CONTACT
            </span>
          </div>
        </div>
      </div>
    </nav>
  );
}
