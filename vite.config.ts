import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [{
    name: 'development-editor',
    apply: 'serve',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        return html.replace('/src/entries/production.ts', '/src/entries/development.ts');
      },
    },
  }],
});
