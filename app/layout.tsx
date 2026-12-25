import type { Metadata, Viewport } from "next";
import { fontVars } from "@/lib/fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Midnight Library", template: "%s | Midnight Library" },
  description: "Монгол аймшгийн зохиолын үзэсгэлэн. Харанхуйд хэн нэгэн байна.",
};

export const viewport: Viewport = { themeColor: "#050909" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="mn" className={fontVars}>
      <body>
        <a className="skip" href="#main">
          Агуулга руу очих
        </a>
        {children}
      </body>
    </html>
  );
}
