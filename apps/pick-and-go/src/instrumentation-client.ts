import { initAnalytics } from "@even/analytics";

initAnalytics({ service: "pick-and-go", appSource: "monorepo", key: process.env.NEXT_PUBLIC_POSTHOG_KEY });
