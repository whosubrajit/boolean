import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Boolean Simplifier — Solve Boolean Algebra Instantly",
  description:
    "Simplify boolean algebra equations using standard notation. Supports NOT (x'), AND (xy), OR (x+y), parentheses, truth tables, and Quine-McCluskey minimization.",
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
