const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');

async function loadModule(relPath) {
  return import(pathToFileURL(path.join(ROOT, relPath)).href);
}

test('dom helpers sanitize URLs and escape HTML', async () => {
  const { escapeHtml, sanitizeUrl, external, experienceHTML } = await loadModule('src/dom.js');

  assert.equal(escapeHtml(`<a href="x">&'test'`), '&lt;a href=&quot;x&quot;&gt;&amp;&#39;test&#39;');
  assert.equal(sanitizeUrl(''), null);
  assert.equal(sanitizeUrl('   '), null);
  assert.equal(sanitizeUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeUrl('data:text/html,<script>alert(1)</script>'), null);
  assert.equal(sanitizeUrl('ftp://example.com'), null);
  assert.equal(sanitizeUrl('https://github.com/example'), 'https://github.com/example');
  assert.equal(sanitizeUrl('http://localhost:3000/demo'), 'http://localhost:3000/demo');

  const safeLink = external('GitHub', 'https://github.com/example');
  assert.match(safeLink, /rel="noopener noreferrer"/);
  assert.match(safeLink, /target="_blank"/);

  const blockedLink = external('<b>Demo</b>', 'javascript:alert(1)');
  assert.match(blockedLink, /aria-disabled="true"/);
  assert.match(blockedLink, /&lt;b&gt;Demo&lt;\/b&gt;/);
  assert.doesNotMatch(blockedLink, /javascript:/);

  const exp = experienceHTML({
    company: 'Acme <Inc>',
    role: 'Engineer',
    dates: '2025',
    summary: 'Built "systems"',
    points: ['Item & detail'],
  });
  assert.match(exp, /Acme &lt;Inc&gt;/);
  assert.match(exp, /Built &quot;systems&quot;/);
  assert.match(exp, /Item &amp; detail/);
});

test('data module exports valid single-source portfolio structures', async () => {
  const { contact, jobs, links, personalProjects, profileText, projects, technologies } = await loadModule('src/data.js');

  assert.equal(typeof profileText, 'string');
  assert.ok(profileText.length > 0);
  assert.ok(contact.email.includes('@'));
  assert.equal(links.repositories.length, projects.length);
  assert.equal(links.demos.length, projects.length);
  assert.equal(jobs.length, 2);
  assert.equal(projects.length, 3);
  assert.equal(technologies.length, 6);
  assert.equal(personalProjects.length, 2);

  for (const job of jobs) {
    assert.ok(job.company && job.role && job.dates && job.summary);
    assert.ok(Array.isArray(job.points) && job.points.length > 0);
  }
  for (const project of projects) {
    assert.ok(project.id && project.name && project.subtitle && project.stack);
    assert.ok(project.evidence);
    assert.ok(Array.isArray(project.pipeline) && project.pipeline.length > 0);
  }
});

test('project copy remains readable between native scroll stops', async () => {
  const { projectCopyOpacity } = await loadModule('src/scroll.js');
  assert.equal(projectCopyOpacity(0.39, 0), 0);
  assert.equal(projectCopyOpacity(1, 0), 1);
  assert.equal(projectCopyOpacity(3.62, 2), 0);
  for (let progress = 0.85; progress <= 3.15; progress += 0.01) {
    const index = Math.round(Math.max(0, Math.min(2, progress - 1)));
    assert.ok(projectCopyOpacity(progress, index) >= 0.82);
  }
});

test('scroll following responds faster to larger crossings', async () => {
  const { scrollFollowRate } = await loadModule('src/scroll.js');
  assert.equal(scrollFollowRate(0, true), 22);
  assert.equal(scrollFollowRate(0, false), 19);
  assert.ok(scrollFollowRate(0.2, true) > scrollFollowRate(0.05, true));
  assert.equal(scrollFollowRate(-1, true), 32);
});

test('demos module generates district GeoJSON, projects points, and analyzes source', async () => {
  const { analyzeSource, createDistrictGeoJson, projectDistrictPoint } = await loadModule('src/demos.js');

  const geo = createDistrictGeoJson();
  assert.equal(geo.type, 'FeatureCollection');
  assert.equal(geo.features.length, 25);
  assert.equal(geo.features[0].properties.name, 'A1');
  assert.equal(geo.features[24].properties.name, 'E5');

  const [cx, cy] = projectDistrictPoint(0, 0, 0);
  assert.equal(cx, 360);
  assert.equal(cy, 267);

  const analysis = analyzeSource("import { load } from './api.js'\n// TODO\nfetch('/x')\nconsole.log(1)");
  assert.deepEqual(analysis.imports, ['./api.js']);
  assert.deepEqual(analysis.notes, [
    'Unfinished task',
    'Check the response status',
    'Remove debug logging',
  ]);

  const clean = analyzeSource("export const ok = async () => { const r = await fetch('/x'); return r.ok; }");
  assert.deepEqual(clean.imports, []);
  assert.deepEqual(clean.notes, []);
});

test('build.cjs produces a valid self-contained HTML bundle', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'portfolio-build-'));
  const outPath = path.join(tempDir, 'Portfolio.html');

  try {
    execFileSync(process.execPath, [path.join(ROOT, 'build.cjs'), '--out', outPath], {
      cwd: os.tmpdir(),
      stdio: 'pipe',
    });

    const html = fs.readFileSync(outPath, 'utf8');
    assert.ok(html.includes('data:font/ttf;base64,'), 'Anton font should be embedded');
    assert.ok(html.includes('data:font/woff2;base64,'), 'Geist font should be embedded');
    assert.doesNotMatch(html, /<link rel="stylesheet" href="style\.css">/);
    assert.doesNotMatch(html, /<script type="module" src="src\/app\.js"><\/script>/);

    const scriptMatches = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
    assert.equal(scriptMatches.length, 1, 'Expected exactly one bundled inline script');

    const bundledJs = scriptMatches[0][1];
    assert.doesNotMatch(bundledJs, /^\s*(?:import|export)\b/m, 'No raw ES module statements should remain');
    assert.doesNotMatch(bundledJs, /<\/script/i, 'Embedded script must not contain raw closing script tags');
    assert.doesNotThrow(() => new Function(bundledJs), 'Bundled JS should parse cleanly');
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('wheel momentum advances one stop and permits reversal', async () => {
  const { wheelStepper } = await loadModule('src/scroll.js');
  const step = wheelStepper();
  assert.deepEqual([step(3, 0), step(6, 14), step(45, 25), step(12, 90), step(2, 140)], [0, 1, 0, 0, 0]);
  assert.equal(step(120, 400), 1);
  assert.equal(step(-80, 460), -1);
  assert.equal(step(-20, 490), 0);
});

test('all interactive architecture steps have explanations', async () => {
  const { projects, studies } = await loadModule('src/data.js');
  assert.equal(projects.length, studies.length);
  projects.forEach((project, index) => {
    assert.equal(studies[index].stages.length, project.pipeline.length);
    assert.ok(studies[index].stages.every(Boolean));
  });
});

test('camera steps land at rest and retrace the same path in reverse', async () => {
  const { cameraFlight } = await loadModule('src/scroll.js');
  assert.deepEqual(cameraFlight(1, 2, 0), { position: 1, velocity: 0, done: false });
  assert.deepEqual(cameraFlight(1, 2, 1), { position: 2, velocity: 0, done: true });
  for (let frame = 0; frame <= 88; frame++) {
    const forward = cameraFlight(1, 2, frame / 100);
    const backward = cameraFlight(2, 1, (88 - frame) / 100);
    assert.ok(Math.abs(forward.position - backward.position) < 1e-10);
    assert.ok(Math.abs(forward.velocity + backward.velocity) < 1e-10);
  }
});

test('lens visits each story focus and stays continuous across chapter boundaries', async () => {
  const {scenes,storyPose} = await loadModule('src/story.js');
  assert.equal(scenes.length,15);
  scenes.forEach(([label,title,copy,note,x,y],i) => {
    assert.ok(label && title && copy && note);
    const at = storyPose(i + 4);
    assert.equal(at.x,x);
    assert.equal(at.y,y);
    for (const offset of [-0.001,0.001]) {
      const near = storyPose(i + 4 + offset);
      assert.ok(Math.hypot(near.x-x,near.y-y,near.radius-at.radius)<0.04);
    }
  });
});
