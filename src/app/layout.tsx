import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const appSans = Plus_Jakarta_Sans({
  variable: "--font-app-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "MIServe - Request MIS Support", template: "%s · MIServe" },
  description: "Request and track MIS support: hardware, software, network and account help.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${appSans.variable} h-full antialiased`}>
      {/* Browser extensions sometimes add attributes to <body> before React loads. */}
      <body className="flex min-h-full flex-col bg-background" suppressHydrationWarning>
        {children}
        <Toaster richColors position="top-right" />
      </body>
    </html>
  );
}
