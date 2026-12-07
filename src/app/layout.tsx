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

const appUrl =
  process.env.NEXT_PUBLIC_APP_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: "RCS Church — CRM, Células & Portal do Membro",
  description:
    "Plataforma completa para administração da RCS Church: membros, famílias, células, ministérios, dízimos e ofertas com PIX, secretaria, patrimônio, mural do membro e automação WhatsApp com IA.",
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "RCS Church",
    title: "RCS Church — Igreja em Células · Gestão & Portal do Membro",
    description:
      "Pastoreie pessoas e multiplique células com clareza. Painel pastoral, gestão de células, mural e portal do membro em um só lugar.",
    images: [
      {
        url: "/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "RCS Church — Igreja em Células · Gestão & Portal do Membro",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "RCS Church — Igreja em Células · Gestão & Portal do Membro",
    description:
      "Painel pastoral, gestão de células, mural e portal do membro em um só lugar.",
    images: ["/og-image.jpg"],
  },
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
