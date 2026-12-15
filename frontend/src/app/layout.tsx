import type { Metadata } from "next";
import type { ReactNode } from "react";

import { AuthProvider } from "@/components/AuthProvider";

import "./globals.css";

export const metadata: Metadata = {
  title: "LIFE OS — Personal AI Life System",
  description:
    "Connect long-term goals to daily execution across academics, learning, health, spiritual life, and productivity.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#F7F6F3] text-[#1C1917]">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
