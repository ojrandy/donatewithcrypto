// Only used by `next build --webpack` (hosts without native Turbopack bindings, e.g. cPanel/old glibc).
// Turbopack (dev + normal builds) processes CSS through the @tailwindcss/turbopack rule in next.config.ts.
const config = {
  plugins: process.env.TAILWIND_POSTCSS ? { "@tailwindcss/postcss": {} } : {},
};
export default config;
