import local from "next/font/local";
import "./style.css";
import "./farm-theme.css";
import "./portal.css";
import "./jalaraksha.css";
const inter = local({
  src: "../../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
  weight: "400 800",
  variable: "--inter",
});
const heading = local({
  src: "../../node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2",
  weight: "400 800",
  variable: "--jakarta",
});
const telugu = local({
  src: "../../node_modules/@fontsource-variable/noto-sans-telugu/files/noto-sans-telugu-telugu-wght-normal.woff2",
  weight: "400 800",
  variable: "--telugu",
});
export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#fffaf5",
};
export const metadata = {
  icons: { icon: "/icon.svg", apple: "/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Jalaraksha AI", statusBarStyle: "default" },
  title: "Jalaraksha AI",
  description: "AI for Agriculture, Water Security and Rural Prosperity",
  manifest: "/manifest.webmanifest",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={[inter.variable, heading.variable, telugu.variable].join(" ")}
    >
      <body>{children}</body>
    </html>
  );
}
