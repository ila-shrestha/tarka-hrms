
import "./globals.css";

export const metadata = {
  title: "Synergy | HRMS",
  description: "Synergy Human Resource Management System",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
