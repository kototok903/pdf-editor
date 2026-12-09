import "@/index.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { AboutPage } from "@/app/AboutPage";
import { AppAnalytics } from "@/app/AppAnalytics";
import { AppErrorBoundary } from "@/app/AppErrorBoundary";
import { TooltipProvider } from "@/components/ui/tooltip";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AppErrorBoundary>
      <TooltipProvider delayDuration={700}>
        <AboutPage />
      </TooltipProvider>
    </AppErrorBoundary>
    <AppAnalytics />
  </StrictMode>,
);
