'use strict';

const BannerlordText = (() => {
  function parse(text) {
    const parts = [];
    const stack = [];
    let current = parts;
    let offset = 0;
    for (const tag of text.matchAll(/\{\?([^{}]*)\}|\{\\\?\}/g)) {
      current.push(text.slice(offset, tag.index));
      offset = tag.index + tag[0].length;
      if (tag[1]?.trim()) {
        if (stack.length >= 64) return [text];
        const branch = { name: tag[1].trim(), yes: [], no: [] };
        current.push(branch);
        stack.push({ parent: current, branch });
        current = branch.yes;
      } else {
        const frame = stack.at(-1);
        if (!frame) return [text];
        if (tag[1] === undefined) {
          current = stack.pop().parent;
        } else {
          if (current === frame.branch.no) return [text];
          current = frame.branch.no;
        }
      }
    }
    if (stack.length) return [text];
    parts.push(text.slice(offset));
    return parts;
  }

  function conditions(text) {
    const names = new Set();
    function collect(parts) {
      for (const part of parts) {
        if (typeof part === 'string') continue;
        names.add(part.name);
        collect(part.yes);
        collect(part.no);
      }
    }
    if (text.includes('{?')) collect(parse(text));
    return names;
  }

  function render(text, enabled) {
    function resolve(parts) {
      return parts.map(part => typeof part === 'string' ? part : resolve(enabled.has(part.name) ? part.yes : part.no)).join('');
    }
    const resolved = text.includes('{?') ? resolve(parse(text)) : text;
    return BannerlordAnimation.strip(resolved).replaceAll('{newline}', '\n');
  }

  return { conditions, render };
})();
