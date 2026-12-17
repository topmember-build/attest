import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Nav } from "@/components/nav";
import { Footer } from "@/components/footer";

const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://topmember-build.github.io";
const metadataBaseUrl = appUrl.endsWith("/") ? appUrl : `${appUrl}/`;

export const metadata: Metadata = {
  metadataBase: new URL(metadataBaseUrl),
  title: "Attest: the truth score for repositories",
  description:
    "Attest reads an entire repository in a single request to SubQ Savant (4M-token context), extracts concrete claims from its docs, and checks each against its code. The result is one number: a Truth Score.",
  applicationName: "Attest",
  keywords: ["SubQ Savant", "long context", "documentation drift", "repository audit", "truth score"],
  openGraph: {
    title: "Attest: the truth score for repositories",
    description:
      "Every repo makes promises about itself. Attest checks them against the code in one 4M-token request and returns a Truth Score, with a verbatim citation for every supported or contradicted verdict.",
    type: "website",
    images: [{ url: "og.png", width: 1200, height: 630, alt: "Attest: the truth score for repositories" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Attest: the truth score for repositories",
    description:
      "Every repo makes promises about itself. Attest checks them against the code in one 4M-token request and returns a Truth Score.",
    images: ["og.png"],
  },
};

export const viewport: Viewport = {
  themeColor: "#f1ede3",
  colorScheme: "light",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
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
