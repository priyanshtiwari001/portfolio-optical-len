const fs = require('node:fs');
const path = require('node:path');

const ROOT = __dirname;
const DEFAULT_OUT = path.resolve(ROOT, '..', 'Portfolio.html');

const MODULE_ORDER = [
  'src/dom.js',
  'src/data.js',
  'src/demos.js',
  'src/optics.js',
  'src/scroll.js',
  'src/story.js',
  'src/app.js',
];

function parseArgs(argv) {
  let outPath = DEFAULT_OUT;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--out') {
      const next = argv[++i];
      if (!next) throw new Error('Missing path after --out');
      outPath = path.resolve(process.cwd(), next);
    } else {
      throw new Error(`Unknown argument: ${argv[i]}`);
    }
  }
  return { outPath };
}

function readRequired(relPath, encoding = 'utf8') {
  const absPath = path.join(ROOT, relPath);
  if (!fs.existsSync(absPath)) {
    throw new Error(`Required asset not found: ${absPath}`);
  }
  return encoding === 'buffer' ? fs.readFileSync(absPath) : fs.readFileSync(absPath, encoding);
}

function escapeInlineScript(source) {
  return source.replace(/<\/script/gi, '<\\/script');
}

function escapeBlockComment(text) {
  return text.replace(/\*\//g, '* /').replace(/<\/script/gi, '<\\/script');
}

function replaceOnce(source, needle, replacement, label) {
  const index = source.indexOf(needle);
  if (index === -1) {
    throw new Error(`Build marker not found for ${label}: ${needle}`);
  }
  if (source.indexOf(needle, index + needle.length) !== -1) {
    throw new Error(`Multiple build markers found for ${label}: ${needle}`);
  }
  return source.slice(0, index) + replacement + source.slice(index + needle.length);
}

/**
 * Converts a local ES module in MODULE_ORDER into plain script source suitable
 * for bundling inside a single classic IIFE (so standalone Portfolio.html works
 * over file:// where type="module" is blocked by CORS).
 */
function stripModuleSyntax(source, relPath) {
  const stripped = source
    .replace(/^import\s+\{[^}]+\}\s+from\s+['"]\.\/[^'"]+['"];\s*\n?/gm, '')
    .replace(/^export\s+(?=(?:async\s+)?function\b|const\b|let\b|class\b)/gm, '');

  // Fail loudly if unsupported ES module syntax is introduced later.
  if (/^\s*(?:import|export)\b/m.test(stripped)) {
    throw new Error(`Unsupported import/export syntax remaining in ${relPath}`);
  }
  return `// --- ${relPath} ---\n${stripped.trim()}`;
}

function build(outPath) {
  const pdfBase64 = readRequired('Priyanshu-Tiwari.pdf', 'buffer').toString('base64');
  const antonBase64 = readRequired('Anton.ttf', 'buffer').toString('base64');
  const geistBase64 = readRequired('Geist.woff2', 'buffer').toString('base64');
  const licenseText = `${readRequired('OFL.txt')}\n${readRequired('Geist-LICENSE.txt')}`;

  let css = readRequired('style.css');
  css = replaceOnce(css, 'url(Anton.ttf)', `url(data:font/ttf;base64,${antonBase64})`, 'Anton font');
  css = replaceOnce(css, 'url(Geist.woff2)', `url(data:font/woff2;base64,${geistBase64})`, 'Geist font');

  let html = readRequired('index.html');
  html = replaceOnce(html, '<link rel="stylesheet" href="style.css">', `<style>\n${css}\n</style>`, 'stylesheet link');
  html = replaceOnce(html, '<script type="module" src="src/app.js"></script>', '', 'module entry script');

  const bundledModules = MODULE_ORDER.map((relPath) => stripModuleSyntax(readRequired(relPath), relPath)).join('\n\n');
  const inlineScript = escapeInlineScript(
    [
      '(() => {',
      "'use strict';",
      `/* ${escapeBlockComment(licenseText)} */`,
      `const resumeBytes = Uint8Array.from(atob('${pdfBase64}'), (char) => char.charCodeAt(0));`,
      `const resumeURL = URL.createObjectURL(new Blob([resumeBytes], { type: 'application/pdf' }));`,
      `document.querySelectorAll('a[href$=".pdf"]').forEach((link) => { link.href = resumeURL; });`,
      bundledModules,
      '})();',
    ].join('\n'),
  );

  html = replaceOnce(html, '</body>', `<script>\n${inlineScript}\n</script>\n</body>`, 'closing body tag');

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, html, 'utf8');

  const kb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
  console.log(`Built ${outPath} (${kb} KB)`);
}

try {
  const { outPath } = parseArgs(process.argv.slice(2));
  build(outPath);
} catch (error) {
  console.error(`Build failed: ${error.message}`);
  process.exitCode = 1;
}
