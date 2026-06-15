import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Chamba.com — Encuentra trabajo rápido",
  description:
    "Ofertas de trabajo remoto e híbrido en México. Empleos en tecnología, fintech y más.",
  openGraph: {
    title: "Chamba.com",
    description: "Encuentra trabajo rápido — empleos remotos e híbridos en México",
    locale: "es_MX",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body className="min-h-screen font-sans">{children}</body>
    </html>
  );
}
