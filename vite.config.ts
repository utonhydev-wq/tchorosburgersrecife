import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      {
        name: 'generate-sitemap',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const siteUrl = 'https://tchorosburgersrecife.vercel.app';
          const rootDir = __dirname;
          const publicDir = path.resolve(rootDir, 'public');
          const distDir = path.resolve(rootDir, 'dist');

          const formatDate = (date: Date): string => date.toISOString().slice(0, 10);
          const entries: Array<{loc: string; lastmod: string; changefreq: string; priority: string}> = [];

          const indexHtmlPath = path.resolve(rootDir, 'index.html');
          if (fs.existsSync(indexHtmlPath)) {
            entries.push({
              loc: `${siteUrl}/`,
              lastmod: formatDate(fs.statSync(indexHtmlPath).mtime),
              changefreq: 'weekly',
              priority: '1.0',
            });
          }

          if (fs.existsSync(publicDir)) {
            const walkPublicHtml = (dir: string, relPrefix: string): void => {
              for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
                if (entry.name === 'assets' && relPrefix === '') continue;
                const fullPath = path.join(dir, entry.name);
                const relPath = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
                if (entry.isDirectory()) {
                  walkPublicHtml(fullPath, relPath);
                } else if (
                  entry.isFile() &&
                  entry.name.endsWith('.html') &&
                  !/^google[a-f0-9]+\.html$/i.test(entry.name) &&
                  entry.name !== '404.html' &&
                  entry.name !== 'index.html'
                ) {
                  entries.push({
                    loc: `${siteUrl}/${relPath}`,
                    lastmod: formatDate(fs.statSync(fullPath).mtime),
                    changefreq: 'monthly',
                    priority: '0.8',
                  });
                }
              }
            };
            walkPublicHtml(publicDir, '');
          }

          const xml =
            '<?xml version="1.0" encoding="UTF-8"?>\n' +
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
            entries
              .map(
                (item) =>
                  '  <url>\n' +
                  `    <loc>${item.loc}</loc>\n` +
                  `    <lastmod>${item.lastmod}</lastmod>\n` +
                  `    <changefreq>${item.changefreq}</changefreq>\n` +
                  `    <priority>${item.priority}</priority>\n` +
                  '  </url>',
              )
              .join('\n') +
            '\n</urlset>\n';

          fs.writeFileSync(path.resolve(publicDir, 'sitemap.xml'), xml, 'utf8');
          if (fs.existsSync(distDir)) {
            fs.writeFileSync(path.resolve(distDir, 'sitemap.xml'), xml, 'utf8');
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
