import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Urbanist, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const urbanist = Urbanist({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-urbanist",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "RCS Church — CRM e Gestão de Igrejas",
  description:
    "Plataforma completa para administração da RCS Church: membros, famílias, células, ministérios, dízimos e ofertas com PIX, secretaria, patrimônio e automação WhatsApp com IA.",
};

const themeInitScript = `
(function(){
  try {
    var t = localStorage.getItem('rcs-theme') || 'dark';
    var d = localStorage.getItem('rcs-density') || 'comfy';
    var f = localStorage.getItem('rcs-frost');
    var root = document.documentElement;
    root.setAttribute('data-theme', t);
    root.setAttribute('data-density', d);
    if (t === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    if (f) root.style.setProperty('--frost', f);
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="pt-BR"
      data-theme="dark"
      data-density="comfy"
      className={`dark ${urbanist.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen antialiased selection:bg-[var(--sig-soft)] selection:text-[var(--sig-text)]">
        <div className="rcs-backdrop" aria-hidden="true" />
        <div className="relative z-10 min-h-screen">{children}</div>
      </body>
    </html>
  );
}
