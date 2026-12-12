import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Tauro Atende",
  description: "Atendente de IA no WhatsApp para barbearias e salões.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
