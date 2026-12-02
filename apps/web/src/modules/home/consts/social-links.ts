export type SocialIcon = "github" | "twitter" | "wave";

export const socialLinks: ReadonlyArray<{
  href: string;
  icon: SocialIcon;
  text: string;
}> = [
  { href: "https://github.com/kWAYTV", icon: "github", text: "github" },
  { href: "https://twitter.com/ogeperc", icon: "twitter", text: "twitter" },
  {
    href: "https://syntheticpressure.com/",
    icon: "wave",
    text: "synthetic pressure",
  },
];
