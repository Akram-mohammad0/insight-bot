import React from "react";
import Hero from "./Hero";
import Features from "./Features";
import UseCases from "./UseCases";
import CTA from "./CTA";
import "./landing.css";

const Landing = () => {
  return (
    <main className="landing-root landing-page">
      <Hero />
      <Features />
      <UseCases />
      <CTA />
    </main>
  );
};

export default Landing;
