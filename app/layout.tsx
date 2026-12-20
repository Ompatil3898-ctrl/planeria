import type { Metadata, Viewport } from "next";
import "@fontsource/antonio/latin-400.css";
import "@fontsource/antonio/latin-500.css";
import "@fontsource/antonio/latin-700.css";
import "@fontsource/manrope/latin-400.css";
import "@fontsource/manrope/latin-500.css";
import "@fontsource/manrope/latin-600.css";
import "@fontsource/manrope/latin-700.css";
import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "./globals.css";
import "./atelier.css";
import PlaneriaProvider from "@/components/PlaneriaProvider";
import Navbar from "@/components/Navbar";
import CartDrawer from "@/components/CartDrawer";
import CustomerChatWidget from "@/components/CustomerChatWidget";

export const metadata: Metadata = {
  title: "Planeria — Botanical Nursery & Living Plants Station",
  description:
    "Explore Planeria's 26+ living plant species, handcrafted terracotta pots, cocopeat mixes, organic fertilizers, heirloom seeds, and interactive botanical care tools.",
};

export const viewport: Viewport = {
  themeColor: "#060907",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-[#060907] font-sans text-[#f5efe2] antialiased">
        <PlaneriaProvider>
          <Navbar />
          {children}
          <CartDrawer />
          <CustomerChatWidget />
        </PlaneriaProvider>
      </body>
    </html>
  );
}
