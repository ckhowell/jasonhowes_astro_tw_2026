// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

// https://astro.build/config
export default defineConfig({
  site: 'https://jasonhowes.com.au',
  integrations: [
    sitemap({
      // Internal test and reference pages: keep them out of search results.
      filter: (page) => !/\/(index-claude|book-layout|style-guide)\/?$/.test(new URL(page).pathname),
    }),
  ],
  devToolbar: { enabled: false },
  vite: {
    plugins: [tailwindcss()]
  }
});
