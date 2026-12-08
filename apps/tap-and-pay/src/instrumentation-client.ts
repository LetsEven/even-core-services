import { initAnalytics } from "@even/analytics";

initAnalytics({ service: "tap-to-pay", appSource: "monorepo", key: process.env.NEXT_PUBLIC_POSTHOG_KEY });
