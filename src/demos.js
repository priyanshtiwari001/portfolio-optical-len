import { createElement } from './dom.js';

const ATLAS_CONFIG = {
  width: 720,
  height: 430,
  centerX: 360,
  centerY: 267,
  scaleX: 58,
  scaleY: 31,
  halfFootprint: 0.43,
  heightScale: 1.4,
  baseLng: 77.39,
  baseLat: 28.54,
  gridSize: 5,
  cellStep: 0.001,
  defaultAngle: 42,
  defaultAddress: 'A3',
  unitCorners: [[-1, -1], [1, -1], [1, 1], [-1, 1]],
};

const SIGNAL_CONFIG = {
  width: 720,
  height: 330,
  baselineY: 302,
  maxBarHeight: 280,
  msScale: 1.8,
  sampleIntervalMs: 160,
  maxSamples: 90,
  maxLogs: 3,
  testSpikeMs: 150,
  barWidth: 5,
  barStep: 8,
  lastBarX: 714,
};

const ORBIT_CHANNEL_NAME = 'orbit-demo-v1';

const ORBIT_SAMPLE_FILES = {
  'main.js': "import { load } from './api.js'\n\n// TODO handle loading\nload().then(console.log)",
  'api.js': "export async function load(){\n  const res = await fetch('/data')\n  return res.json()\n}",
};

/**
 * Generates the sample GeoJSON district displayed in Atlas City.
 * @returns {{ type: 'FeatureCollection', features: Array<{ type: 'Feature', properties: { name: string, height: number }, geometry: { type: 'Point', coordinates: [number, number] } }> }}
 */
export function createDistrictGeoJson() {
  const { gridSize, baseLng, baseLat, cellStep } = ATLAS_CONFIG;
  const rows = 'ABCDE';
  return {
    type: 'FeatureCollection',
    features: Array.from({ length: gridSize * gridSize }, (_, i) => ({
      type: 'Feature',
      properties: {
        name: `${rows[i % gridSize]}${1 + Math.floor(i / gridSize)}`,
        height: 18 + ((i * 23) % 83),
      },
      geometry: {
        type: 'Point',
        coordinates: [
          baseLng + ((i % gridSize) - 2) * cellStep,
          baseLat + (Math.floor(i / gridSize) - 2) * cellStep,
        ],
      },
    })),
  };
}

/**
 * Projects district grid coordinates onto the isometric canvas plane.
 * @param {number} x
 * @param {number} y
 * @param {number} angleRadians
 * @returns {[number, number]}
 */
export function projectDistrictPoint(x, y, angleRadians) {
  const cos = Math.cos(angleRadians);
  const sin = Math.sin(angleRadians);
  return [
    ATLAS_CONFIG.centerX + ATLAS_CONFIG.scaleX * (x * cos - y * sin),
    ATLAS_CONFIG.centerY + ATLAS_CONFIG.scaleY * (x * sin + y * cos),
  ];
}

/**
 * Runs local static checks and extracts ES module import specifiers without executing source.
 * @param {string} source
 * @returns {{ imports: string[], notes: string[] }}
 */
export function analyzeSource(source) {
  const text = String(source ?? '');
  const notes = [];
  if (text.includes('TODO')) notes.push('Unfinished task');
  if (text.includes('fetch(') && !text.includes('.ok')) notes.push('Check the response status');
  if (text.includes('console.log')) notes.push('Remove debug logging');

  const imports = [...text.matchAll(/from ['"]([^'"]+)/g)].map((match) => match[1]);
  return { imports, notes };
}

function fillPolygon(ctx, points, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  points.forEach(([px, py], index) => {
    if (index === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.fill();
}

function mountAtlasCity(host) {
  const canvas = createElement('canvas', {
    width: ATLAS_CONFIG.width,
    height: ATLAS_CONFIG.height,
    'aria-label': 'Isometric district map',
  });
  const searchInput = createElement('input', {
    type: 'search',
    value: ATLAS_CONFIG.defaultAddress,
    maxlength: 3,
  });
  const rotateInput = createElement('input', {
    type: 'range',
    min: 0,
    max: 360,
    value: ATLAS_CONFIG.defaultAngle,
  });
  const themeToggle = createElement('button', { type: 'button', textContent: 'Night' });
  const output = createElement('output');

  const tools = createElement(
    'div',
    { className: 'tools' },
    createElement('label', {}, 'Address ', searchInput),
    createElement('label', {}, 'Rotate ', rotateInput),
    themeToggle,
  );
  host.append(canvas, tools, output);

  const ctx = canvas.getContext('2d');
  const district = createDistrictGeoJson();
  let night = false;

  function render() {
    const angle = (Number(rotateInput.value) * Math.PI) / 180;
    const query = searchInput.value.trim().toUpperCase();

    ctx.fillStyle = night ? '#090d20' : '#dddde9';
    ctx.fillRect(0, 0, ATLAS_CONFIG.width, ATLAS_CONFIG.height);

    const blocks = district.features.map((feature) => {
      const [lng, lat] = feature.geometry.coordinates;
      const x = (lng - ATLAS_CONFIG.baseLng) * 1000;
      const y = (lat - ATLAS_CONFIG.baseLat) * 1000;
      return {
        ...feature.properties,
        z: projectDistrictPoint(x, y, angle)[1],
        corners: ATLAS_CONFIG.unitCorners.map(([u, v]) =>
          projectDistrictPoint(x + u * ATLAS_CONFIG.halfFootprint, y + v * ATLAS_CONFIG.halfFootprint, angle),
        ),
      };
    }).sort((a, b) => a.z - b.z);

    for (const { corners, height, name } of blocks) {
      const roof = corners.map(([cx, cy]) => [cx, cy - height * ATLAS_CONFIG.heightScale]);
      corners.forEach(([cx, cy], i) => {
        const j = (i + 1) % 4;
        if (corners[j][0] < cx) {
          fillPolygon(
            ctx,
            [corners[i], corners[j], roof[j], roof[i]],
            corners[j][1] > cy ? '#544092' : '#9078df',
          );
        }
      });

      fillPolygon(ctx, roof, name === query ? '#ff5939' : night ? '#8c9bf4' : '#fbfaff');
      ctx.fillStyle = '#161529';
      ctx.font = 'bold 15px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(name, (roof[0][0] + roof[2][0]) / 2, (roof[0][1] + roof[2][1]) / 2 + 5);
    }

    const chosen = blocks.find((block) => block.name === query);
    output.textContent = chosen
      ? `${chosen.name}  /  ${chosen.height} m · Sample district`
      : 'Choose an address from A1 to E5';
  }

  const handleToggle = () => {
    night = !night;
    themeToggle.textContent = night ? 'Day' : 'Night';
    render();
  };

  host.addEventListener('input', render);
  themeToggle.addEventListener('click', handleToggle);
  render();

  return () => {
    host.removeEventListener('input', render);
    themeToggle.removeEventListener('click', handleToggle);
  };
}

function mountSignalLab(host) {
  const canvas = createElement('canvas', {
    width: SIGNAL_CONFIG.width,
    height: SIGNAL_CONFIG.height,
    'aria-label': 'Live frame intervals',
  });
  const thresholdSelect = createElement(
    'select',
    {},
    createElement('option', { textContent: '33' }),
    createElement('option', { textContent: '50' }),
    createElement('option', { textContent: '100' }),
  );
  const spikeButton = createElement('button', { type: 'button', textContent: 'Test spike' });
  const freezeButton = createElement('button', { id: 'freeze', type: 'button', textContent: 'Pause' });
  const output = createElement('output', { 'aria-live': 'polite' });
  const logList = createElement('ol');

  const tools = createElement(
    'div',
    { className: 'tools' },
    createElement('label', {}, 'Alert above ', thresholdSelect, ' ms'),
    spikeButton,
    freezeButton,
  );
  host.append(canvas, tools, output, logList);

  const ctx = canvas.getContext('2d');
  const samples = [];
  let frameId = 0;
  let lastFrame = 0;
  let lastSample = 0;
  let frozen = false;
  let injectSpike = false;

  const handleSpike = () => {
    injectSpike = true;
    frozen = false;
    freezeButton.textContent = 'Pause';
  };
  const handleFreeze = () => {
    frozen = !frozen;
    freezeButton.textContent = frozen ? 'Resume' : 'Pause';
  };
  // Reset baseline on tab visibility change so browser background throttling
  // is not reported as a rendering delay spike.
  const handleVisibility = () => {
    if (!document.hidden) lastFrame = 0;
  };

  spikeButton.addEventListener('click', handleSpike);
  freezeButton.addEventListener('click', handleFreeze);
  document.addEventListener('visibilitychange', handleVisibility);

  function tick(now) {
    frameId = requestAnimationFrame(tick);
    if (lastFrame === 0) {
      lastFrame = now;
      return;
    }
    const deltaMs = now - lastFrame;
    lastFrame = now;
    if (frozen || now - lastSample < SIGNAL_CONFIG.sampleIntervalMs) return;
    lastSample = now;

    const threshold = Number(thresholdSelect.value);
    const value = injectSpike ? SIGNAL_CONFIG.testSpikeMs : Math.round(deltaMs);
    samples.push(value);
    if (samples.length > SIGNAL_CONFIG.maxSamples) samples.shift();

    ctx.fillStyle = '#12121b';
    ctx.fillRect(0, 0, SIGNAL_CONFIG.width, SIGNAL_CONFIG.height);
    ctx.fillStyle = '#ffffff40';
    ctx.fillRect(0, SIGNAL_CONFIG.baselineY - threshold * SIGNAL_CONFIG.msScale, SIGNAL_CONFIG.width, 2);

    samples.forEach((sample, i) => {
      const barHeight = Math.min(SIGNAL_CONFIG.maxBarHeight, sample * SIGNAL_CONFIG.msScale);
      const x = SIGNAL_CONFIG.lastBarX - (samples.length - 1 - i) * SIGNAL_CONFIG.barStep;
      ctx.fillStyle = sample > threshold ? '#ff6847' : '#ab94ff';
      ctx.fillRect(x, SIGNAL_CONFIG.baselineY - barHeight, SIGNAL_CONFIG.barWidth, barHeight);
    });

    output.textContent = `${value} ms · ${value > threshold ? 'Above threshold' : 'Within threshold'}`;

    const previousExceeded = samples.at(-2) > threshold;
    if (injectSpike || (value > threshold && !previousExceeded)) {
      const row = createElement('li', {
        textContent: `${injectSpike ? 'Test' : 'Frame delay'} · ${value} ms · ${new Date().toLocaleTimeString()}`,
      });
      logList.prepend(row);
      if (logList.children.length > SIGNAL_CONFIG.maxLogs) logList.lastChild.remove();
    }
    injectSpike = false;
  }

  frameId = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(frameId);
    spikeButton.removeEventListener('click', handleSpike);
    freezeButton.removeEventListener('click', handleFreeze);
    document.removeEventListener('visibilitychange', handleVisibility);
  };
}

function createSafeBroadcastChannel(name) {
  if (location.protocol === 'file:' || typeof window.BroadcastChannel !== 'function') {
    return null;
  }
  try {
    return new BroadcastChannel(name);
  } catch {
    return null;
  }
}

function mountOrbitStudio(host) {
  const fileSelect = createElement(
    'select',
    { 'aria-label': 'Sample file' },
    createElement('option', { textContent: 'main.js' }),
    createElement('option', { textContent: 'api.js' }),
  );
  const reviewButton = createElement('button', { type: 'button', textContent: 'Review' });
  const editor = createElement('textarea', { 'aria-label': 'Sample code', spellcheck: 'false' });
  const output = createElement('output');
  const note = createElement('p', {
    textContent: 'Sample AI note · Consider a separate loading state for the dashboard.',
  });

  host.append(createElement('div', { className: 'tools' }, fileSelect, reviewButton), editor, output, note);

  const files = { ...ORBIT_SAMPLE_FILES };
  const channel = createSafeBroadcastChannel(ORBIT_CHANNEL_NAME);
  const currentFile = () => fileSelect.value;

  function review() {
    const { imports, notes } = analyzeSource(editor.value);
    const importLine = `Imports → ${imports.join(', ') || 'none'}`;
    const noteLine = notes.join(' · ') || 'No matching rule warnings';
    const syncLine = channel ? '\nEdits sync across open demo tabs.' : '';
    output.textContent = `${importLine}\n${noteLine}${syncLine}`;
  }

  function loadSelectedFile() {
    editor.value = files[currentFile()];
    review();
  }

  const handleInput = () => {
    const fileName = currentFile();
    files[fileName] = editor.value;
    channel?.postMessage([fileName, editor.value]);
  };

  const handleMessage = (event) => {
    if (!Array.isArray(event.data) || event.data.length !== 2) return;
    const [fileName, value] = event.data;
    if (typeof fileName !== 'string' || typeof value !== 'string') return;
    if (!Object.hasOwn(files, fileName)) return;
    files[fileName] = value;
    if (fileName === currentFile()) loadSelectedFile();
  };

  editor.addEventListener('input', handleInput);
  fileSelect.addEventListener('change', loadSelectedFile);
  reviewButton.addEventListener('click', review);
  if (channel) channel.addEventListener('message', handleMessage);

  loadSelectedFile();

  return () => {
    editor.removeEventListener('input', handleInput);
    fileSelect.removeEventListener('change', loadSelectedFile);
    reviewButton.removeEventListener('click', review);
    if (channel) {
      channel.removeEventListener('message', handleMessage);
      channel.close();
    }
  };
}

/**
 * Mounts the requested interactive project demo into host and returns a cleanup callback.
 * @param {number} index
 * @param {HTMLElement} host
 * @returns {() => void}
 */
export function mountDemo(index, host) {
  host.replaceChildren();
  if (index === 0) return mountAtlasCity(host);
  if (index === 1) return mountSignalLab(host);
  return mountOrbitStudio(host);
}
