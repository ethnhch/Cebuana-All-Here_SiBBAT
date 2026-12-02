import type { Metadata, Viewport } from "next";
import { SerwistProvider } from "@serwist/turbopack/react";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { BASE_PATH, THEME_COLOR } from "@/lib/pwa";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Cebuana All-Here",
  description: "Staff-facing mule ring detector. Leads, not verdicts.",
  applicationName: "Cebuana All-Here",
  appleWebApp: { capable: true, title: "All-Here", statusBarStyle: "default" },
  icons: { apple: `${BASE_PATH}/icons/apple-touch-icon.png` },
};
export const viewport: Viewport = { themeColor: THEME_COLOR };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <SerwistProvider
          swUrl={`${BASE_PATH}/serwist/sw.js`}
          options={{ scope: `${BASE_PATH}/` }}
          disable={process.env.NODE_ENV === "development"}
        >
          {children}
        </SerwistProvider>
      </body>
    </html>
  );
}
