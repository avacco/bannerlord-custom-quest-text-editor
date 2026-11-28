'use strict';

const ModFolder = (() => {
  const generatedDirectories = new Set(['.git', '.vs', 'bin', 'obj', 'node_modules', 'packages']);
  const maxOffset = 0xffffffff;
  const maxEntries = 0xffff;
  const encoder = new TextEncoder();
  const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
    for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
    return value;
  });

  function read(files) {
    const entries = new Map();
    const candidates = [];
    const name = files[0].webkitRelativePath.split('/')[0];
    for (const file of files) {
      const path = file.webkitRelativePath;
      const segments = path.split('/');
      const root = segments.shift();
      const filename = segments.pop();
      if (root !== name || filename !== file.name || /[\\:\0]/.test(path)
        || path.split('/').some(part => !part || part === '.' || part === '..') || !filename || entries.has(path)) {
        throw new Error('La selección contiene rutas de archivos no válidas o repetidas.');
      }
      entries.set(path, file);
      if (/\.(?:cs|xml)$/i.test(filename) && !segments.some(part => generatedDirectories.has(part.toLowerCase()))) candidates.push(file);
    }
    return { name, entries, candidates };
  }

  async function crc32(blob) {
    let crc = 0xffffffff;
    const reader = blob.stream().getReader();
    while (true) {
      const { done, value } = await reader.read();
      if (done) return (crc ^ 0xffffffff) >>> 0;
      for (const byte of value) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
    }
  }

  // ZIP32 uses little-endian fields. Store entries without compression so the
  // editor can build the archive offline using the original File objects.
  function header(size, fields) {
    const view = new DataView(new ArrayBuffer(size));
    for (const [offset, width, value] of fields) {
      if (width === 2) view.setUint16(offset, value, true);
      else view.setUint32(offset, value, true);
    }
    return view.buffer;
  }

  async function archive(folder, replacements) {
    const tooLarge = () => new Error('La carpeta supera el límite de una exportación ZIP (4 GB o 65 534 archivos).');
    const files = new Map(folder.entries);
    for (const [path, data] of replacements) {
      if (files.has(path)) continue;
      if (!path.startsWith(folder.name + '/') || /[\\:\0]/.test(path)
        || path.split('/').some(part => !part || part === '.' || part === '..')) throw new Error('La ruta nueva queda fuera de la carpeta del mod.');
      files.set(path, data);
    }
    if (files.size >= maxEntries) throw tooLarge();
    const entries = [];
    let offset = 0;
    let directorySize = 0;
    for (const [path, file] of files) {
      const name = encoder.encode(path);
      const data = replacements.get(path) ?? file;
      entries.push({ path, file, name, data, offset });
      offset += 30 + name.length + data.size;
      directorySize += 46 + name.length;
      if (name.length > maxEntries || offset + directorySize + 22 >= maxOffset) throw tooLarge();
    }
    const parts = [];
    const directory = [];
    for (const { path, file, name, data, offset: start } of entries) {
      let crc;
      try { crc = await crc32(data); } catch {
        throw new Error('No se pudo leer «' + path + '». Vuelve a seleccionar la carpeta si cambió en el disco.');
      }
      const date = new Date(file.lastModified ?? Date.now());
      const year = Math.min(2107, Math.max(1980, date.getFullYear()));
      const dosDate = ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
      const dosTime = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
      const flags = 0x0800; // UTF-8 filenames
      parts.push(header(30, [[0, 4, 0x04034b50], [4, 2, 20], [6, 2, flags], [10, 2, dosTime], [12, 2, dosDate],
        [14, 4, crc], [18, 4, data.size], [22, 4, data.size], [26, 2, name.length]]), name, data);
      directory.push(header(46, [[0, 4, 0x02014b50], [4, 2, 20], [6, 2, 20], [8, 2, flags], [12, 2, dosTime], [14, 2, dosDate],
        [16, 4, crc], [20, 4, data.size], [24, 4, data.size], [28, 2, name.length], [42, 4, start]]), name);
    }
    const end = header(22, [[0, 4, 0x06054b50], [8, 2, entries.length], [10, 2, entries.length],
      [12, 4, directorySize], [16, 4, offset]]);
    return new Blob([...parts, ...directory, end], { type: 'application/zip' });
  }

  return { read, archive };
})();
