import { Geist, Geist_Mono } from "next/font/google";

const geistSans = Geist({
  display: "swap",
  subsets: ["latin"],
  variable: "--font-geist-sans",
  weight: ["400", "500", "600"],
});

const geistMono = Geist_Mono({
  display: "swap",
  subsets: ["latin"],
  variable: "--font-geist-mono",
  weight: "400",
});

export const fontVariables = `${geistSans.variable} ${geistMono.variable}`;
