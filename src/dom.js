/**
 * Escapes text for safe insertion into HTML strings or attributes.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => {
    switch (char) {
      case '&': return '&amp;';
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '"': return '&quot;';
      default: return '&#39;';
    }
  });
}

/**
 * Allows only explicit http/https URLs so editable profile links cannot inject
 * executable schemes such as javascript:.
 * @param {string} rawUrl
 * @returns {string | null}
 */
export function sanitizeUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Builds a DOM element with attributes, dataset values, text, and child nodes.
 * @param {string} tag
 * @param {Record<string, unknown>} [props]
 * @param {...(Node | string | null | undefined | false)} children
 * @returns {HTMLElement}
 */
export function createElement(tag, props = {}, ...children) {
  const node = document.createElement(tag);

  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key === 'className') {
      node.className = String(value);
    } else if (key === 'textContent') {
      node.textContent = String(value);
    } else if (key === 'dataset' && typeof value === 'object') {
      for (const [dataKey, dataValue] of Object.entries(value)) {
        if (dataValue != null) node.dataset[dataKey] = String(dataValue);
      }
    } else if (value === true) {
      node.setAttribute(key, '');
    } else {
      node.setAttribute(key, String(value));
    }
  }

  for (const child of children) {
    if (child == null || child === false) continue;
    node.append(typeof child === 'string' ? document.createTextNode(child) : child);
  }

  return node;
}

/**
 * Renders an external link safely, or a disabled placeholder when blank/invalid.
 * @param {string} label
 * @param {string} url
 * @returns {HTMLAnchorElement | HTMLSpanElement}
 */
export function createExternalLink(label, url) {
  const safeHref = sanitizeUrl(url);
  if (safeHref) {
    return createElement('a', {
      href: safeHref,
      target: '_blank',
      rel: 'noopener noreferrer',
      textContent: `${label} ↗`,
    });
  }
  return createElement('span', {
    className: 'pending',
    'aria-disabled': 'true',
    textContent: `${label} · coming soon`,
  });
}

/**
 * HTML-string variant kept for compatibility with external/template callers.
 * Escapes content and validates the destination URL protocol.
 * @param {string} label
 * @param {string} url
 * @returns {string}
 */
export function external(label, url) {
  const safeHref = sanitizeUrl(url);
  const safeLabel = escapeHtml(label);
  return safeHref
    ? `<a href="${escapeHtml(safeHref)}" target="_blank" rel="noopener noreferrer">${safeLabel} ↗</a>`
    : `<span class="pending" aria-disabled="true">${safeLabel} · coming soon</span>`;
}

/**
 * Builds the DOM nodes for a single work-experience entry.
 * @param {{ company: string, role: string, dates: string, summary: string, points: string[] }} job
 * @returns {DocumentFragment}
 */
export function createExperienceFragment(job) {
  const fragment = document.createDocumentFragment();
  fragment.append(
    createElement('small', { textContent: job.dates }),
    createElement('h3', { textContent: job.company }),
    createElement('b', { textContent: job.role }),
    createElement('p', { textContent: job.summary }),
    createElement(
      'ul',
      {},
      ...job.points.map((point) => createElement('li', { textContent: point })),
    ),
  );
  return fragment;
}

/**
 * HTML-string variant of a work-experience entry using safe escaping.
 * @param {{ company: string, role: string, dates: string, summary: string, points: string[] }} job
 * @returns {string}
 */
export function experienceHTML(job) {
  const items = job.points.map((point) => `<li>${escapeHtml(point)}</li>`).join('');
  return `<small>${escapeHtml(job.dates)}</small><h3>${escapeHtml(job.company)}</h3><b>${escapeHtml(job.role)}</b><p>${escapeHtml(job.summary)}</p><ul>${items}</ul>`;
}
