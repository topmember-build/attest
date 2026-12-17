import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import "./globals.css";
import { Nav } from "@/components/nav";
import { Footer } from "@/components/footer";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const instrumentSerif = Instrument_Serif({ variable: "--font-display", subsets: ["latin"], weight: "400" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "https://topmember-build.github.io"),
  title: "Attest: the truth score for repositories",
  description:
    "Attest reads an entire repository in a single request to SubQ Savant (4M-token context) and checks every claim its docs make against its code. The result is one number: a Truth Score.",
  applicationName: "Attest",
  keywords: ["SubQ Savant", "long context", "documentation drift", "repository audit", "truth score"],
  openGraph: {
    title: "Attest: the truth score for repositories",
    description:
      "Every repo makes promises about itself. Attest checks them against the code in one 4M-token request and returns a Truth Score, with a verbatim citation for every verdict.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Attest: the truth score for repositories",
    description:
      "Every repo makes promises about itself. Attest checks them against the code in one 4M-token request and returns a Truth Score.",
  },
};

export const viewport: Viewport = {
  themeColor: "#f1ede3",
  colorScheme: "light",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} ${instrumentSerif.variable} h-full antialiased`}>
      <body className="min-h-full">
        <div className="flex min-h-dvh flex-col">
          <Nav />
          <main className="flex-1">{children}</main>
          <Footer />
        </div>
      </body>
    </html>
  );
}
