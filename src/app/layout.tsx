import type { Metadata } from "next";
import { Noto_Sans_Kannada, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const notoKannada = Noto_Sans_Kannada({
  variable: "--font-kannada",
  subsets: ["kannada", "latin"],
  weight: ["400", "500", "600", "700"],
});

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-latin",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "SVARANTHA WorkMate — ಕನ್ನಡ AI ಸಹಾಯಕ",
  description:
    "ಕನ್ನಡದಲ್ಲಿ ಮಾತನಾಡಿ ಕಾರ್ಯಗಳು ಮತ್ತು ಜ್ಞಾಪನೆಗಳನ್ನು ನಿರ್ವಹಿಸುವ AI ಉತ್ಪಾದಕತೆ ಸಹಾಯಕ — Shivaantha Technologies.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="kn"
      className={`${notoKannada.variable} ${jakarta.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-canvas text-ink flex flex-col">
        {children}
      </body>
    </html>
  );
}
