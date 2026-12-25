import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The admin is its own app, but it reuses the main site's code in ../src (store, pages, styles).
export default defineConfig({
  plugins: [react()],
  // Same logo and favicon as the main site.
  publicDir: "../public",
  // Supabase keys come from the main site's .env.
  envDir: "..",
  resolve: {
    // Code in ../src must use this app's copy of React, not look for one beside it.
    dedupe: ["react", "react-dom"],
  },
  server: {
    port: 5180,
    // The server code lives on the main site (vercel.json does the same for the live admin).
    proxy: { "/api/tiktok/insights": { target: "https://www.createarn.com", changeOrigin: true } },
    fs: { allow: [".."] },
  },
});
