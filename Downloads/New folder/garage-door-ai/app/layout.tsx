import "./globals.css";

export const metadata = {
  title: "GarageGuard AI | Free Balance Checker, SpringSight, and Door Fax",
  description:
    "GarageGuard AI leads with a free garage door balance checker, extends into SpringSight callback prevention for companies, and keeps long-term door history in Door Fax.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-950 text-slate-50 antialiased">{children}</body>
    </html>
  );
}
