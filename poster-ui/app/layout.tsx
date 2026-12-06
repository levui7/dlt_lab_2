import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Poster dApp",
  description: "Гостевая книга Poster в сети Sepolia",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru" className="h-full antialiased">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
