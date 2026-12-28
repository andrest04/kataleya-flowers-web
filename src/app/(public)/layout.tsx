import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import type { ReactNode } from "react";
import { Suspense } from "react";

import AnalyticsConsent from "@/components/shared/AnalyticsConsent";
import Footer from "@/components/shared/Footer";
import Navbar from "@/components/shared/Navbar";
import WhatsAppFloat from "@/components/shared/WhatsAppFloat";
import { getSiteSettings } from "@/features/settings/queries/getSiteSettings";
import { analyticsMode } from "@/lib/analyticsConsent";
import { GA_MEASUREMENT_ID } from "@/lib/constants";

export default async function PublicLayout({ children }: { children: ReactNode }) {
  const settings = await getSiteSettings();
  const mode = analyticsMode({
    VERCEL_ENV: process.env.VERCEL_ENV,
    ANALYTICS_CONSENT_PREVIEW: process.env.ANALYTICS_CONSENT_PREVIEW,
  });

  return (
    <>
      {mode === "off" ? null : <AnalyticsConsent gaId={GA_MEASUREMENT_ID} mode={mode} />}
      <Suspense fallback={<div className="h-16" />}>
        <Navbar settings={settings} />
      </Suspense>
      {children}
      <Footer settings={settings} showAnalyticsSettings={mode !== "off"} />
      <WhatsAppFloat settings={settings} />
      <Analytics />
      <SpeedInsights />
    </>
  );
}
