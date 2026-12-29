import { readFileSync, writeFileSync } from 'node:fs'

// Make a double-clickable copy for reviewing the demo without a dev server.
const read = path => readFileSync('dist/' + path, 'utf8')
const html = read('index.html')
  .replace(/<link rel="stylesheet"[^>]*href="\/([^"]+)"[^>]*>/g,
    (_, file) => '<style>' + read(file) + '</style>')
  .replace(/<script type="module"[^>]*src="\/([^"]+)"><\/script>/,
    (_, file) => '<script type="module">' + read(file).replace(/<\/script/gi, '<\\/script') + '</script>')
if (!html.includes('<style>') || !html.includes('<script type="module">')) {
  throw new Error('Could not embed the frontend assets')
}
writeFileSync('dist/NoteMind.html', html)
