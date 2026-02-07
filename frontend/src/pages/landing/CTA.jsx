import React from "react";
import { Link } from "react-router-dom";
import { FiMail } from "react-icons/fi";
import { FaInstagram, FaXTwitter } from "react-icons/fa6";

const Footer = React.memo(() => {
  const year = new Date().getFullYear();

  return (
    <footer className="footer" role="contentinfo">
      <div className="footer-top">
        <nav className="footer-links" aria-label="Footer navigation">
          <ul>
            <li><Link to="/">Home</Link></li>
            <li><Link to="/register">Create Account</Link></li>
            <li><Link to="/login">Sign In</Link></li>
            <li><Link to="/about">About</Link></li>
            <li><Link to="/contact">Contact Us</Link></li>
          </ul>
        </nav>

        <div className="footer-social" aria-label="Social links">
          <a
            href="mailto:support@meetinsight.ai"
            aria-label="MeetInsight on Email"
            data-label="MeetInsight on Email"
          >
            <FiMail />
          </a>

          <a
            href="https://instagram.com/meetinsight"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="MeetInsight on Instagram"
            data-label="MeetInsight on Instagram"
          >
            <FaInstagram />
          </a>

          <a
            href="https://twitter.com/meetinsight"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="MeetInsight on Twitter"
            data-label="MeetInsight on Twitter"
          >
            <FaXTwitter />
          </a>
        </div>
      </div>

      <div className="footer-bottom">
        <div className="footer-meta">
          © {year} MeetInsight. Built for privacy-first meeting intelligence.

        </div>
      </div>
    </footer>
  );
});

export default Footer;
