import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LuqGarage",
  description: "Gestión de talleres de chapa y pintura.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es" className="dark">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
