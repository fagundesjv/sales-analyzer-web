import { interV3 } from "@content-ventures/design-system/v3";
import "./globals.css";
import "./workspace.css";
import "./phone-app.css";
export const metadata = {
  icons: {icon:"/assets/sales-mark.svg"},
  description:
    "Recupere vendas pela análise das conversas e dos retornos da operação comercial.",
  robots: { index: false, follow: false },
  // Added to the home screen, it opens as an app: full screen, no browser bars.
  manifest: "/assets/manifest.json",
  appleWebApp: { capable: true, title: "Zoe", statusBarStyle: "default" },
};
export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: process.env.NEXT_PUBLIC_SALES_MODE === "integrated" ? "#0b0b0b" : [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0b0b" },
  ],
};
export default function Layout({ children }) {
  return (
    <html lang="pt-BR" className={interV3.variable}>
      <body>{children}</body>
    </html>
  );
}
