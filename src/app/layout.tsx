import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Boolean Simplifier — Solve Boolean Algebra Instantly",
  description:
    "Simplify boolean algebra equations using standard notation. Supports NOT, AND, OR, XOR, XNOR, truth tables, and step-by-step simplification.",
  openGraph: {
    title: "Boolean Simplifier — Solve Boolean Algebra Instantly",
    description: "Simplify boolean algebra equations using standard notation. Supports NOT, AND, OR, XOR, XNOR, truth tables, and step-by-step simplification.",
    url: "https://whosubrajit.github.io/boolean", // Update with your actual domain when deployed
    siteName: "Boolean Algebra Engine",
    images: [
      {
        url: "/opengraph-image.png", // Next.js will serve this from your public folder or src/app folder
        width: 1200,
        height: 630,
        alt: "Boolean Algebra Engine Preview",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Boolean Simplifier — Solve Boolean Algebra Instantly",
    description: "Simplify boolean algebra equations using standard notation.",
    images: ["/twitter-image.png"], // Next.js will also serve this automatically
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
