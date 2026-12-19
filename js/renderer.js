/**
 * renderer.js — DOM Builder Module
 *
 * Single Responsibility: translate data objects into DOM nodes.
 * This module has NO knowledge of where data comes from and
 * NO knowledge of where the resulting nodes go in the document.
 *
 * Dependency Inversion: depends on abstract shape of data
 * (plain objects), not on concrete imports from data.js.
 *
 * @module renderer
 */

'use strict';

import { getIcon } from './icons.js';

/* ── Helpers ──────────────────────────────────────────────── */

/**
 * Creates a DOM element with optional class names and inner HTML.
 * @param {string} tag
 * @param {string[]} [classes]
 * @param {string}   [html]
 * @returns {HTMLElement}
 */
function el(tag, classes = [], html = '') {
  const node = document.createElement(tag);
  if (classes.length) node.className = classes.join(' ');
  if (html)           node.innerHTML  = html;
  return node;
}

/**
 * Escapes a string for safe use inside HTML attributes.
 * @param {string} str
 * @returns {string}
 */
function esc(str) {
  return str
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
}

/* ── Section renderers (Interface Segregation) ────────────── */

/* ── Document (PDF) helpers ───────────────────────────────── */

/**
 * Turns a base64 data URI into an object URL for a PDF Blob.
 * @param {string} src  data:application/pdf;base64,...
 * @returns {string}
 */
function pdfObjectUrl(src) {
  const byteStr = atob(src.split(',')[1]);
  const bytes   = new Uint8Array(byteStr.length);
  for (let i = 0; i < byteStr.length; i++) bytes[i] = byteStr.charCodeAt(i);
  return URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
}

/** Opens a PDF in a new tab (browser viewer). */
function openPdf(src) {
  const url = pdfObjectUrl(src);
  window.open(url, '_blank', 'noopener');
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/**
 * Saves a PDF to disk with a real file name (object URLs shown in the
 * browser viewer have no name, so downloading from there loses ".pdf").
 */
function downloadPdf(src, fileName) {
  const url = pdfObjectUrl(src);
  const a   = document.createElement('a');
  a.href     = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** "Cajero/a de Supermercado" → "cajero-a-de-supermercado" */
function fileSlug(text) {
  return text
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
}

/**
 * Builds the clickable title of a document plus its download button.
 * `pdfSrc` may be one data URI or an array (several files per item).
 * @param {string}          title
 * @param {string|string[]} pdfSrc
 * @param {string}          ownerName  used in the downloaded file name
 * @returns {HTMLElement}
 */
function renderDocTitle(title, pdfSrc, ownerName) {
  const sources = (Array.isArray(pdfSrc) ? pdfSrc : [pdfSrc]).filter(Boolean);
  const base    = `${fileSlug(ownerName)}-${fileSlug(title)}`;
  const row     = el('div', ['doc-title']);

  const btn = el('button', ['cert-item__name', 'cert-item__name--link']);
  btn.textContent = title;
  btn.title       = `Ver diploma: ${title}`;
  btn.setAttribute('aria-label', `Abrir diploma de ${title}`);
  btn.addEventListener('click', () => sources.forEach(openPdf));

  const dl = el('button', ['doc-download'], getIcon('download'));
  dl.title = `Descargar PDF: ${title}`;
  dl.setAttribute('aria-label', `Descargar PDF de ${title}`);
  dl.addEventListener('click', () => {
    sources.forEach((src, i) => {
      const suffix = sources.length > 1 ? `-${i + 1}` : '';
      setTimeout(() => downloadPdf(src, `${base}${suffix}.pdf`), i * 400);
    });
  });

  row.append(btn, dl);
  return row;
}

/**
 * Renders the profile photo element.
 * @param {string} src   - base64 data URL or file path
 * @param {string} alt
 * @returns {HTMLElement}
 */
export function renderPhoto(src, alt) {
  const wrapper = el('div', ['header__photo']);
  const img     = document.createElement('img');
  img.src   = src;
  img.alt   = esc(alt);
  img.className = 'header__photo-img';
  img.width  = 110;
  img.height = 110;
  wrapper.appendChild(img);
  return wrapper;
}

/**
 * Renders the name / tagline / location block.
 * @param {object} person
 * @returns {HTMLElement}
 */
export function renderNameBlock(person) {
  const wrapper = el('div', ['header__name']);

  const h1 = el('h1', ['header__title'],
      `${esc(person.firstName)}<br><em>${esc(person.lastName)}</em>`);

  const tagline = el('p', ['header__tagline'], esc(person.tagline));

  const location = el('span', ['header__location'],
      `<span class="header__location-icon">${getIcon('pin')}</span>
     ${esc(person.location)}`);

  wrapper.append(h1, tagline, location);
  return wrapper;
}

/**
 * Renders the contact links block.
 * @param {Array<{label,href,display,icon}>} contacts
 * @returns {HTMLElement}
 */
export function renderContact(contacts) {
  const wrapper = el('div', ['header__contact']);

  contacts.forEach(({ label, href, display, icon }) => {
    const a = document.createElement('a');
    a.href      = esc(href);
    a.className = 'header__contact-link';
    a.setAttribute('aria-label', esc(label));

    if (href.startsWith('http')) {
      a.target = '_blank';
      a.rel    = 'noopener noreferrer';
    }

    a.innerHTML =
        `<span class="header__contact-icon">${getIcon(icon)}</span>
       ${esc(display)}`;

    wrapper.appendChild(a);
  });

  return wrapper;
}

/**
 * Renders the summary quote strip.
 * @param {string} summary
 * @returns {HTMLElement}
 */
export function renderQuoteStrip(summary) {
  return el('div', ['quote-strip'],
      `<span class="quote-strip__mark" aria-hidden="true">"</span>
     <p class="quote-strip__text">${esc(summary)}</p>`);
}

/**
 * Renders a single experience item.
 * @param {object} exp
 * @returns {HTMLElement}
 */
function renderExpItem(exp) {
  const tags = exp.tags
      .map(t => `<span class="tag">${esc(t)}</span>`)
      .join('');
  const bullets = exp.bullets
      .map(b => `<li>${esc(b)}</li>`)
      .join('');

  return el('article', ['exp-item'],
      `<div class="exp-item__date">
       <span class="exp-item__year">${esc(exp.year)}</span>
       ${esc(exp.period)}
     </div>
     <div class="exp-item__body">
       <div class="exp-item__role">${esc(exp.role)}</div>
       <div class="exp-item__company">${esc(exp.company)}</div>
       <ul class="exp-item__bullets">${bullets}</ul>
       <div class="exp-item__tags">${tags}</div>
     </div>`);
}

/**
 * Renders the full experience section.
 * @param {Array} experiences
 * @returns {HTMLElement}
 */
export function renderExperience(experiences) {
  const section = el('section', ['section']);
  section.setAttribute('aria-labelledby', 'section-experience');

  const heading = el('h2', ['section-label']);
  heading.id          = 'section-experience';
  heading.textContent = 'Experiencia';
  section.appendChild(heading);

  experiences.forEach(exp => section.appendChild(renderExpItem(exp)));
  return section;
}

/**
 * Renders the skills card.
 * @param {Array<{name}>} skills
 * @returns {HTMLElement}
 */
export function renderSkillsCard(skills) {
  const card = el('div', ['sidebar-card']);
  const h2   = el('h2', ['section-label']);
  h2.textContent = 'Habilidades';
  card.appendChild(h2);

  const ul = el('ul', ['skill-list']);
  skills.forEach(({ name }) => ul.appendChild(el('li', ['skill-list__item'], esc(name))));

  card.appendChild(ul);
  return card;
}

/**
 * Renders the languages card (compact chips, same look as skills).
 * @param {Array<{label}>} languages
 * @returns {HTMLElement}
 */
export function renderLanguagesCard(languages) {
  const card = el('div', ['sidebar-card']);
  const h2   = el('h2', ['section-label']);
  h2.textContent = 'Idiomas';
  card.appendChild(h2);

  const ul = el('ul', ['skill-list']);
  languages.forEach(({ label }) => ul.appendChild(el('li', ['skill-list__item'], esc(label))));
  card.appendChild(ul);
  return card;
}

/**
 * Renders the education card.
 * Supports conditional rendering for items with attachment diplomas.
 * @param {Array<{degree,school,period,pdfSrc}>} education
 * @param {string} [ownerName]  used in downloaded file names
 * @returns {HTMLElement}
 */
export function renderEducationCard(education, ownerName = 'cv') {
  const card = el('div', ['sidebar-card']);
  const h2   = el('h2', ['section-label']);
  h2.textContent = 'Educación';
  card.appendChild(h2);

  education.forEach(({ degree, school, period, pdfSrc }) => {
    const item = el('div', ['edu-item']);

    // Degree title: clickable (view) + download button if a PDF is available
    if (pdfSrc) {
      item.appendChild(renderDocTitle(degree, pdfSrc, ownerName));
    } else {
      item.appendChild(el('div', ['edu-item__degree'], esc(degree)));
    }

    // Issuer school and period block
    item.appendChild(el('div', ['edu-item__school'], esc(school)));
    item.appendChild(el('div', ['edu-item__year'], esc(period)));

    card.appendChild(item);
  });

  return card;
}

/**
 * Renders the certifications card.
 * Each cert name opens its PDF in a new tab; a button next to it downloads it.
 * @param {Array<{name,issuer,period,tags,pdfSrc}>} certifications
 * @param {string} [ownerName]  used in downloaded file names
 * @returns {HTMLElement}
 */
export function renderCertificationsCard(certifications, ownerName = 'cv') {
  const card = el('div', ['sidebar-card']);
  const h2   = el('h2', ['section-label']);
  h2.textContent = 'Formación';
  card.appendChild(h2);

  certifications.forEach(({ name, issuer, period, tags, pdfSrc }) => {
    const tagsHtml = tags
        .map(t => `<span class="cert-tag">${esc(t)}</span>`)
        .join('');

    const item = el('div', ['cert-item']);

    // Name — clickable (view) + download button if a PDF is available
    if (pdfSrc) {
      item.appendChild(renderDocTitle(name, pdfSrc, ownerName));
    } else {
      item.appendChild(el('div', ['cert-item__name'], esc(name)));
    }

    item.appendChild(el('div', ['cert-item__issuer'],  esc(issuer)));
    item.appendChild(el('div', ['cert-item__period'],   esc(period)));
    item.appendChild(el('div', ['cert-item__tags'],     tagsHtml));

    card.appendChild(item);
  });

  return card;
}

/**
 * Renders the driving licenses card.
 * @param {Array<{type,label,issued,expires}>} licenses
 * @param {string} [mobilityNote]
 * @returns {HTMLElement}
 */
export function renderLicensesCard(licenses, mobilityNote) {
  const card = el('div', ['sidebar-card']);
  const h2   = el('h2', ['section-label']);
  h2.textContent = 'Permisos de Conducir';
  card.appendChild(h2);

  const grid = el('div', ['license-grid']);
  licenses.forEach(({ type, label, issued, expires }) => {
    const item = el('div', ['license-item'],
        `<div class="license-item__circle" aria-label="${esc(type)}">${esc(type)}</div>
         <div class="license-item__info">
           <span class="license-item__label">${esc(label)}</span>
           <span class="license-item__dates">${esc(issued)} – ${esc(expires)}</span>
         </div>`);
    grid.appendChild(item);
  });

  card.appendChild(grid);

  if (mobilityNote) {
    card.appendChild(el('p', ['license-mobility-note'], esc(mobilityNote)));
  }

  return card;
}
