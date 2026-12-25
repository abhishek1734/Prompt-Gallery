import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { MotionProvider } from "@/components/MotionProvider";
import { SettingsProvider } from "@/components/SettingsProvider";
import { AuthProvider } from "@/components/AuthProvider";
import { InteractionsProvider } from "@/components/InteractionsProvider";
import { SoundEffectsProvider } from "@/components/SoundEffectsProvider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "https://skillsgallery.vercel.app"
  ),
  title: "Skills Gallery",
  description:
    "A curated gallery of reusable AI skills and prompts you can browse, filter, and copy.",
  verification: {
    google: "VAPqtku60NN5IWeeCkr5fHzMUAneBIm1jqTQG4ilAzg",
  },
};

// Applies saved theme before first paint to prevent light/dark flash
const themeInitScript = `
(() => {
  try {
    const saved = localStorage.getItem('pg-theme');
    if (saved === 'light' || saved === 'dark') {
      document.documentElement.setAttribute('data-theme', saved);
    }
  } catch {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-full bg-background text-foreground font-sans">
        <MotionProvider>
          <SettingsProvider>
            <SoundEffectsProvider />
            <AuthProvider>
              <InteractionsProvider>{children}</InteractionsProvider>
            </AuthProvider>
          </SettingsProvider>
        </MotionProvider>
      </body>
    </html>
  );
}
