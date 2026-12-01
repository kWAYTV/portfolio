/**
 * Each tool links to its official homepage. `spoken` is a fuller link text
 * for the few names too short to describe where a link goes.
 */
export const stack: ReadonlyArray<{
  href: string;
  name: string;
  spoken?: string;
}> = [
  { href: "https://www.python.org/", name: "Python" },
  { href: "https://www.typescriptlang.org/", name: "TypeScript" },
  { href: "https://tc39.es/", name: "JavaScript" },
  { href: "https://go.dev/", name: "Go", spoken: "Go programming language" },
  { href: "https://www.c-language.org/", name: "C" },
  { href: "https://isocpp.org/", name: "C++" },
  { href: "https://www.rust-lang.org/", name: "Rust" },
  { href: "https://www.lua.org/", name: "Lua" },
  { href: "https://www.swift.org/", name: "Swift" },
  { href: "https://godotengine.org/", name: "Godot" },
  { href: "https://react.dev/", name: "React" },
  { href: "https://nextjs.org/", name: "Next.js" },
  { href: "https://nodejs.org/", name: "Node.js" },
  { href: "https://tailwindcss.com/", name: "Tailwind CSS" },
  { href: "https://threejs.org/", name: "Three.js" },
  { href: "https://gsap.com/", name: "GSAP" },
  { href: "https://expressjs.com/", name: "Express" },
  { href: "https://socket.io/", name: "Socket.io" },
  { href: "https://redis.io/", name: "Redis" },
  { href: "https://getpino.io/", name: "pino" },
  { href: "https://babeljs.io/", name: "Babel" },
  { href: "https://git-scm.com/", name: "Git" },
  { href: "https://expo.dev/", name: "Expo" },
  { href: "https://rekordbox.com/en/", name: "Rekordbox" },
];
