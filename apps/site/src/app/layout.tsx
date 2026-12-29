import type { Metadata } from "next";
import "./globals.css";
import "./editor-ux.css";


export const metadata: Metadata = {
  title: "VAMO — Travel itineraries by real travelers",
  description: "Detailed travel itineraries created by people who have been there. Plan your next trip with real experience.",
  keywords: "travel, itineraries, trip planning, creators, VAMO",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en-US">
      <body>{children}</body>
    </html>
  );
}
