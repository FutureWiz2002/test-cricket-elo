import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Test Cricket Index",
  description: "Explore historic Test cricket Elo ratings, trajectories, and team records.",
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
