import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Quran School Admin",
  description: "Director and admin dashboard for Quran school management.",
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
