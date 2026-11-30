'use strict';

// Antes de que venga algún intelectual, *sí*, esto fue generado por IA. Creo que fue Opus 5.5. Ya ni me acuerdo.
// Osea, mira esta maraña, viejo. Ni aunque lo intente voy a entenderlo.

const LocalizationCatalog = (() => {
  const sourceLimit = 3_000_000;
  const cache = new WeakMap();
  const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
  const forbidden = /[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/u;
  const keyPattern = /^[A-Za-z0-9_.-]{1,180}$/;
  const declaration = '<?xml version="1.0" encoding="utf-8"?>\n';

  function unpack(value) {
    return value.replace(/\r\n|[\r\n\t]/g, ' ').replace(/&(amp|lt|gt|quot|apos|#\d+|#x[\da-fA-F]+);/g, (_, entity) => {
      if (entity[0] !== '#') return entities[entity];
      return String.fromCodePoint(entity[1] === 'x' ? parseInt(entity.slice(2), 16) : Number(entity.slice(1)));
    });
  }

  function pack(value, quote) {
    const escapes = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '\n': '&#10;', '\r': '&#13;', '\t': '&#9;' };
    escapes[quote] = quote === '"' ? '&quot;' : '&apos;';
    return value.replace(/[&<>"'\r\n\t]/g, char => escapes[char] ?? char);
  }

  function locate(source) {
    const rows = [];
    const stack = [];
    const tags = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<(\/?)([\w:.-]+)((?:[^<>"']|"[^"]*"|'[^']*')*)>/gu;
    for (const tag of source.matchAll(tags)) {
      const [, closing, name, attributes] = tag;
      if (!name) continue;
      const elementEnd = tag.index + tag[0].length;
      if (closing) {
        const row = stack.pop();
        if (row) row.elementRange.end = elementEnd;
        continue;
      }
      let row;
      if (['string', 'text'].includes(name.split(':').at(-1))) {
        const attrs = new Map();
        for (const attr of attributes.matchAll(/([^\s=]+)\s*=\s*(["'])([\s\S]*?)\2/g)) {
          const end = tag.index + 1 + name.length + attr.index + attr[0].length - 1;
          attrs.set(attr[1], { start: end - attr[3].length, end, quote: attr[2], value: unpack(attr[3]) });
        }
        if (attrs.has('id') && attrs.has('text')) {
          row = { name, id: attrs.get('id').value, span: attrs.get('text'), elementRange: { start: tag.index, end: elementEnd } };
          rows.push(row);
        }
      }
      if (!attributes.endsWith('/')) stack.push(row);
    }
    return rows;
  }

  function readDocument(source, filename) {
    if (typeof source !== 'string' || source.length > sourceLimit || /<!DOCTYPE/i.test(source)) throw new Error('El archivo XML no es válido.');
    const doc = new DOMParser().parseFromString(source, 'application/xml');
    if (doc.querySelector('parsererror')) throw new Error('«' + filename + '» contiene XML inválido.');
    return doc;
  }

  function parse(catalog, source, allowEmpty = false) {
    if (!catalog || typeof catalog.filename !== 'string' || (catalog.path !== undefined && typeof catalog.path !== 'string')) {
      throw new Error('El catálogo XML no es válido.');
    }
    const doc = readDocument(source, catalog.filename);
    const rows = [...doc.querySelectorAll('string[id][text], text[id][text]')];
    const root = doc.documentElement;
    const container = ['strings', 'texts'].includes(root.tagName) ? root
      : (root.tagName === 'base' ? [...root.children].find(node => node.tagName === 'strings') : undefined);
    if (!rows.length && !container && !allowEmpty) throw new Error('«' + catalog.filename + '» no contiene entradas de texto reconocibles.');
    const language = doc.querySelector('tags > tag[language]')?.getAttribute('language')?.trim() ?? '';
    const spans = locate(source);
    const matched = rows.length === spans.length && rows.every((node, index) =>
      node.tagName === spans[index].name && node.getAttribute('id') === spans[index].id && node.getAttribute('text') === spans[index].span.value);
    let size = source.length;
    const entries = rows.map((node, index) => {
      const id = node.getAttribute('id');
      const original = node.getAttribute('text');
      const span = matched ? spans[index].span : null;
      let text = original;
      let length = span ? span.end - span.start : 0;
      return {
        id, original, span, elementRange: matched ? spans[index].elementRange : null, catalog, language, filename: catalog.filename,
        get text() { return text; },
        update(value) {
          if (!span) throw new Error('No se pudo ubicar el atributo de texto en el XML original.');
          if (forbidden.test(value)) throw new Error('El texto contiene un carácter que XML no admite.');
          const nextLength = value === original ? span.end - span.start : pack(value, span.quote).length;
          const nextSize = size + nextLength - length;
          if (nextSize > sourceLimit) throw new Error('El cambio supera el tamaño admitido para un catálogo XML.');
          size = nextSize;
          length = nextLength;
          text = value;
        },
      };
    });
    const entryTag = container && ([...container.children].find(node => ['string', 'text'].includes(node.tagName))?.tagName
      ?? (container.tagName === 'texts' ? 'text' : 'string'));
    return { source, language, entries, container: container?.tagName, entryTag, root: root.tagName };
  }

  function read(catalog, allowEmpty = false) {
    if (!cache.has(catalog)) cache.set(catalog, parse(catalog, catalog?.source, allowEmpty));
    return cache.get(catalog);
  }

  function generate(catalog) {
    const { source, entries } = read(catalog);
    let cursor = 0;
    const parts = [];
    for (const entry of entries) {
      if (entry.text === entry.original) continue;
      const { start, end, quote } = entry.span;
      parts.push(source.slice(cursor, start), pack(entry.text, quote));
      cursor = end;
    }
    parts.push(source.slice(cursor));
    return parts.join('');
  }

  function appendChild(source, name, child) {
    const tags = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<(\/?)([\w:.-]+)(?:[^<>"']|"[^"]*"|'[^']*')*>/gu;
    const matches = [...source.matchAll(tags)].filter(tag => tag[2] === name);
    const [open, close] = matches;
    if (!open || open[1] || matches.length > 2) throw new Error('No se pudo ubicar el contenedor de las entradas XML.');
    const newline = source.includes('\r\n') ? '\r\n' : '\n';
    const lineStart = index => Math.max(source.lastIndexOf('\n', index - 1), source.lastIndexOf('\r', index - 1)) + 1;
    const openingIndent = /^[\t ]*/.exec(source.slice(lineStart(open.index), open.index))[0];
    if (!close && /\/\s*>$/.test(open[0])) {
      const expanded = open[0].replace(/[\t ]*\/\s*>$/, '>');
      return source.slice(0, open.index) + expanded + newline + openingIndent + '  ' + child + newline
        + openingIndent + '</' + name + '>' + source.slice(open.index + open[0].length);
    }
    if (!close?.[1]) throw new Error('No se pudo ubicar el cierre de las entradas XML.');
    const start = lineStart(close.index);
    const closingIndent = source.slice(start, close.index);
    if (!/^[\t ]*$/.test(closingIndent)) return source.slice(0, close.index) + child + source.slice(close.index);
    const inner = source.slice(open.index + open[0].length, start);
    const indents = [...inner.matchAll(/^[\t ]+(?=<[^/!?])/gm)];
    const indent = indents[0]?.[0] ?? closingIndent + '  ';
    return source.slice(0, start) + indent + child + newline + source.slice(start);
  }

  function addEntry(catalog, id, text) {
    const { container, entryTag, entries } = read(catalog);
    if (!container) throw new Error('Este XML no tiene un contenedor de cadenas compatible.');
    if (!keyPattern.test(id)) throw new Error('Usa una clave de hasta 180 letras, números, puntos, guiones o guiones bajos.');
    if (entries.some(entry => entry.id === id)) throw new Error('La clave ya existe en el catálogo.');
    if (forbidden.test(text)) throw new Error('El texto contiene un carácter que XML no admite.');
    const row = `<${entryTag} id="${id}" text="${pack(text, '"')}" />`;
    cache.set(catalog, parse(catalog, appendChild(generate(catalog), container, row)));
  }

  function replaceSource(catalog, source) {
    const result = parse(catalog, source, true);
    if (!result.entries.length && !result.container && result.root !== read(catalog).root) {
      throw new Error('El XML debe conservar un contenedor de localización o la raíz del catálogo original.');
    }
    cache.set(catalog, result);
  }

  function removeEntry(entry) {
    const { catalog } = entry;
    const index = read(catalog).entries.indexOf(entry);
    const source = generate(catalog);
    const range = parse(catalog, source, true).entries[index]?.elementRange;
    if (!range) throw new Error('No se pudo ubicar la entrada en el XML. Puedes quitarla desde XML completo.');
    let { start, end } = range;
    const line = Math.max(source.lastIndexOf('\n', start - 1), source.lastIndexOf('\r', start - 1)) + 1;
    const trailing = /^[\t ]*(?:\r\n|\r|\n)/.exec(source.slice(end));
    if (trailing && /^[\t ]*$/.test(source.slice(line, start))) {
      start = line;
      end += trailing[0].length;
    }
    replaceSource(catalog, source.slice(0, start) + source.slice(end));
  }

  function create(filename, path, language) {
    if (!language || forbidden.test(language)) throw new Error('Indica el nombre del idioma tal como aparece en Bannerlord.');
    const source = declaration + `<base type="string">\n  <tags>\n    <tag language="${pack(language, '"')}" />\n  </tags>\n  <strings>\n  </strings>\n</base>\n`;
    return { filename, path, source };
  }

  function readManifest(file) {
    if (!file || typeof file.filename !== 'string' || (file.path !== undefined && typeof file.path !== 'string')) {
      throw new Error('El registro de idioma no es válido.');
    }
    const root = readDocument(file.source, file.filename).documentElement;
    const language = root.tagName === 'LanguageData' && root.getAttribute('id')?.trim();
    if (!language) throw new Error('«' + file.filename + '» no declara un idioma válido.');
    return { language, paths: [...root.children].filter(node => node.tagName === 'LanguageFile').map(node => node.getAttribute('xml_path')) };
  }

  function manifest(path, language, xmlPath, previous) {
    const filename = 'language_data.xml';
    const base = previous?.source ?? declaration + `<LanguageData id="${pack(language, '"')}">\n</LanguageData>\n`;
    const current = readManifest({ filename, source: base });
    if (current.language !== language) throw new Error('El archivo «' + path + '» ya pertenece al idioma «' + current.language + '».');
    if (previous && (!xmlPath || current.paths.some(path => path?.replaceAll('\\', '/') === xmlPath))) return previous;
    const source = xmlPath ? appendChild(base, 'LanguageData', `<LanguageFile xml_path="${pack(xmlPath, '"')}" />`) : base;
    readManifest({ filename, source });
    return { filename, path, source, original: previous?.original ?? previous?.source };
  }

  return { read, generate, addEntry, removeEntry, replaceSource, create, readManifest, manifest, keyPattern };
})();
