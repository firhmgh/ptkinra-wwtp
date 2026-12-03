import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Nunito_Sans, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";

const nunitoSans = Nunito_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#008187",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: "Dashboard WWTP / IPAL PT KINRA",
  description:
    "Sistem Informasi Lingkungan Hidup, Matriks 34 Langkah RKL-RPL Rinci, Administrasi Surat Resmi, Utilitas WTP/WWTP/Listrik, Checklist Audit, & ISPU PT Kawasan Industri Nusantara.",
  icons: {
    icon: [
      { url: "/favicon.ico" },
      // { url: "/icon-96x96.png", sizes: "96x96", type: "image/png" },
      // { url: "/icon-192x192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "152x152", type: "image/png" },
    ],
    shortcut: ["/favicon.ico"],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const themeCookie = cookies().get("kinra_tema")?.value;
  const theme = themeCookie === "dark" ? "dark" : "light";

  return (
    <html
      lang="id"
      data-theme={theme}
      className={`${nunitoSans.variable} ${ibmPlexMono.variable}`}
    >
      <body className="antialiased min-h-screen bg-page text-ink">
        <div className="brand-top-stripe no-print" aria-hidden="true" />
        {children}
      </body>
    </html>
  );
}
