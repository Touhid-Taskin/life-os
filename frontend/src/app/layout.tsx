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
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#07090E] text-[#F5F7FA]">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
