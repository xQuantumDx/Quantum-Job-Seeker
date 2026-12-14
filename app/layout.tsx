import "@fontsource-variable/inter";
import "./globals.css";
export const metadata = {
  title: "Quantum Job Hunter AI",
  description: "Your personal job intelligence dashboard",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
