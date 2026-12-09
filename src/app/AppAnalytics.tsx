import { Analytics, type BeforeSend } from "@vercel/analytics/react";

import { maskProjectIdInUrl } from "@/features/editor/lib/project-route-utils";

// Report all project pages under one path instead of one per generated id.
const beforeSend: BeforeSend = (event) => ({
  ...event,
  url: maskProjectIdInUrl(event.url),
});

export function AppAnalytics() {
  return <Analytics beforeSend={beforeSend} />;
}
