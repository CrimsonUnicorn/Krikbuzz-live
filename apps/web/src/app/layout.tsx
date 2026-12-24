import { AuthProvider } from "../lib/auth";
import { Header } from "../components/Header";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Krikbuzz Live",
  description: "Live cricket match centre",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>
          <a className="skip" href="#main">
            Skip to content
          </a>
          <Header />
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}
