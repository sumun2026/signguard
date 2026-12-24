import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SignGuard — Should I Sign This? | Privacy-First EIP-712 & Permit2 Decoder",
  description:
    "100% read-only, offline-first Web3 signature decoder. Translate EIP-712 JSON, ERC-2612 Permits, Permit2, Seaport orders, and raw calldata into plain English before you sign.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-slate-950 text-slate-100 antialiased selection:bg-emerald-500/30 selection:text-emerald-200">
        {children}
      </body>
    </html>
  );
}
