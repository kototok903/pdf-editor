import "@/index.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import App from "@/App";
import { AppAnalytics } from "@/app/AppAnalytics";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
    <AppAnalytics />
  </StrictMode>,
);
