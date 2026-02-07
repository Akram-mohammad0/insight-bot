import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { Buffer } from "buffer";

window.Buffer = Buffer;

import App from "./app/App";
import Providers from "./app/providers";

// Global styles
import "./styles/base.css";
import "./styles/layout.css";
import "./styles/theme.dark.css";
import "./styles/animations.css";
import "./styles/utilities.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <Providers>
        <App />
      </Providers>
    </BrowserRouter>
  </React.StrictMode>
);
