import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const tempOutDir = path.resolve(rootDir, '.single-build-tmp');
const outDir = path.resolve(rootDir, 'standalone');
const outFile = path.resolve(outDir, 'index.html');
const publicDir = path.resolve(rootDir, 'public');

function toDataUri(filePath, mime) {
  const buf = fs.readFileSync(filePath);
  return `data:${mime};base64,${buf.toString('base64')}`;
}

function escapeInlineScript(js) {
  // Prevent premature closing of the <script> tag inside HTML parser.
  return js.replace(/<\/script/gi, '<\\/script');
}

function escapeInlineStyle(css) {
  return css.replace(/<\/style/gi, '<\\/style');
}

async function run() {
  fs.rmSync(tempOutDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  await build({
    root: rootDir,
    configFile: false,
    base: './',
    publicDir: false,
    plugins: [react(), tailwindcss()],
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': rootDir,
      },
    },
    define: {
      'process.env.NODE_ENV': JSON.stringify('production'),
    },
    build: {
      outDir: tempOutDir,
      emptyOutDir: true,
      target: 'es2020',
      cssCodeSplit: false,
      assetsInlineLimit: 100_000_000,
      minify: 'esbuild',
      lib: {
        entry: path.resolve(rootDir, 'src/standalone-entry.tsx'),
        name: 'ApnaSheherApp',
        formats: ['iife'],
        fileName: () => 'bundle.js',
      },
      rollupOptions: {
        output: {
          assetFileNames: '[name][extname]',
        },
      },
    },
  });

  const files = fs.readdirSync(tempOutDir);
  const jsFile = files.find((f) => f.endsWith('.js'));
  const cssFile = files.find((f) => f.endsWith('.css'));

  if (!jsFile) {
    throw new Error(`No JS bundle produced in ${tempOutDir}`);
  }

  const jsCode = fs.readFileSync(path.join(tempOutDir, jsFile), 'utf8');
  const cssCode = cssFile
    ? fs.readFileSync(path.join(tempOutDir, cssFile), 'utf8')
    : '';

  const iconSvgUri = toDataUri(path.join(publicDir, 'icon.svg'), 'image/svg+xml');
  const appleIconUri = toDataUri(
    path.join(publicDir, 'apple-touch-icon.png'),
    'image/png',
  );

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
    <title>Apna Sheher — Open World City Game</title>
    <meta name="description" content="Offline 16:9 landscape 3D open-world city life game with car showroom business, garage repairs, delivery jobs, taxi runs, and interactive GPS map." />
    <meta property="og:title" content="Apna Sheher — Open World City Game" />
    <meta property="og:description" content="Offline 16:9 landscape 3D open-world city life game with car showroom business, garage repairs, delivery jobs, taxi runs, and interactive GPS map." />
    <meta property="og:type" content="website" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="theme-color" content="#0f1115" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <meta name="apple-mobile-web-app-title" content="ApnaSheher" />
    <link rel="apple-touch-icon" href="${appleIconUri}" />
    <link rel="icon" type="image/svg+xml" href="${iconSvgUri}" />
    <style>${escapeInlineStyle(cssCode)}</style>
  </head>
  <body class="bg-[#0c0e12] text-stone-100 overflow-hidden select-none">
    <div id="root"></div>
    <script>${escapeInlineScript(jsCode)}</script>
  </body>
</html>
`;

  fs.writeFileSync(outFile, html, 'utf8');
  fs.rmSync(tempOutDir, { recursive: true, force: true });

  const stats = fs.statSync(outFile);
  console.log(
    `Standalone single-file HTML created: ${path.relative(rootDir, outFile)} (${(stats.size / (1024 * 1024)).toFixed(2)} MB)`,
  );
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
