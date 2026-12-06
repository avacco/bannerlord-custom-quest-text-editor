'use strict';

// Antes de que venga algún intelectual, *sí*, esto fue generado por IA. Creo que fue Opus 5.5. Ya ni me acuerdo.
// Osea, mira esta maraña, viejo. Ni aunque lo intente voy a entenderlo.
// Bueno, este sí es más entendible que el csharp. Pero igual.

(() => {
  const $ = id => document.getElementById(id);
  const board = $('board');
  const stage = $('stage');
  const canvas = $('connections');
  const context = canvas.getContext('2d');
  const inspector = $('inspector-content');
  const modal = $('modal');
  const modalContent = $('modal-content');
  const camera = { x: 0, y: 0, scale: 1 };
  let project = DialogueProject.demo();
  let opened = [project];
  let catalogs = [];
  let languageManifests = [];
  let textSources = [];
  let dialogueHelpers = [];
  let content = { popups: [], quests: [], persuasion: [] };
  let modFolder = null;
  let savedWorkspace;
  let importing = false;
  let translations = new Map();
  let xmlVariants = new Map();
  let textMembers = new Map();
  let language = '';
  const savedReferences = new WeakMap();
  const indexedSources = new WeakMap();
  const dirtyProjects = new Set();
  const dirtyCatalogs = new Set();
  const dirtyStoryFiles = new Set();
  const xmlDrafts = new Map();
  const textConditions = new Set();
  const textPreviews = new WeakMap();
  let selectedState;
  let selectedLine;
  let connecting = null;
  let pointer = null;
  let drag = null;
  let suppressClick = false;
  let noticeTimer;
  let nextId = 0;
  let nextField = 0;
  let lastSlot = 0;

  function element(tag, className, label) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (label !== undefined) node.textContent = label;
    return node;
  }

  function button(label, action, className) {
    const node = element('button', className, label);
    node.type = 'button';
    node.addEventListener('click', action);
    return node;
  }

  function actionButton(label, action, className, reason) {
    const control = button(label, action, className);
    if (!reason) return control;
    const wrapper = element('span', 'blocked-action');
    const tooltip = element('span', 'action-tooltip', reason);
    tooltip.id = `action-tooltip-${++nextField}`;
    tooltip.setAttribute('role', 'tooltip');
    wrapper.tabIndex = 0;
    wrapper.setAttribute('role', 'group');
    wrapper.setAttribute('aria-label', label);
    wrapper.setAttribute('aria-describedby', tooltip.id);
    control.disabled = true;
    control.setAttribute('aria-describedby', tooltip.id);
    wrapper.append(control, tooltip);
    return wrapper;
  }

  const findState = id => project.states.find(state => state.id === id);
  const findLine = id => project.lines.find(line => line.id === id);
  const linesFor = id => project.lines.filter(line => line.source === id);
  const registrations = () => project.csharp ? CSharpDialogue.registrations(project.csharp).slots : [];
  const titleOf = state => state.title.trim() || state.token || 'Estado sin nombre';
  const speakerOf = line => line.speaker === 'player' ? 'Jugador' : 'PNJ';
  const captionOf = line => displayText(line).trim().split('\n')[0] || (line.consequence ? 'Acción sin texto' : 'Línea sin texto');
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  function notice(message) {
    const node = $('notice');
    clearTimeout(noticeTimer);
    (modal.open ? modal : document.body).append(node);
    node.textContent = message;
    node.hidden = false;
    noticeTimer = setTimeout(() => { node.hidden = true; }, 3400);
  }

  function metadata() {
    const count = project.lines.length;
    const exits = project.states.filter(state => state.external).length;
    const size = `${count} ${count === 1 ? 'línea' : 'líneas'} · ${exits} ${exits === 1 ? 'salida' : 'salidas'}`;
    $('project-summary').textContent = `${modFolder ? modFolder.name + ' · ' : ''}${size}${project.csharp ? ' · C#' : ''}${catalogs.length ? ' · XML ' + catalogs.length : ''}${textSources.length ? ' · Fuentes de texto ' + textSources.length : ''}`;
    const pending = hasUnsavedChanges();
    const status = $('save-status');
    const label = pending ? 'Cambios sin guardar' : savedWorkspace.saved ? 'Cambios guardados' : 'Sin cambios';
    if (status.textContent !== label) status.textContent = label;
    status.dataset.state = pending ? 'pending' : savedWorkspace.saved ? 'saved' : 'clean';
    const undo = $('undo-project');
    undo.disabled = !pending;
    undo.title = savedWorkspace.saved ? 'Volver a la última versión guardada' : 'Volver a la versión inicial del proyecto';
    const { errors, warnings } = DialogueProject.validate(project);
    const issues = errors.length + warnings.length;
    $('validation-button').textContent = issues ? `Validación · ${issues}` : 'Validación';
    $('validation-button').classList.toggle('issues', Boolean(issues));
  }

  function change() {
    dirtyProjects.add(project);
    metadata();
    renderGraph();
  }

  function select(state, line) {
    selectedState = state;
    selectedLine = line;
    lastSlot = findLine(line)?.slot ?? lastSlot;
    connecting = null;
    renderGraph();
    renderInspector();
  }

  function renderGraph() {
    const focus = document.activeElement;
    const focusId = focus?.dataset.graphControl;
    const fragment = document.createDocumentFragment();
    let replacement;
    function identify(control, id) {
      control.dataset.graphControl = id;
      if (focusId === id) replacement = control;
    }

    for (const state of project.states) {
      const card = element('article', 'node');
      card.dataset.state = state.id;
      card.style.left = `${state.x}px`;
      card.style.top = `${state.y}px`;
      card.classList.toggle('external', state.external);
      card.classList.toggle('selected', state.id === selectedState);
      const head = button('', () => {
        if (connecting) {
          const line = findLine(connecting);
          line.destination = state.id;
          select(line.source, line.id);
          change();
          notice(`Conectado a «${titleOf(state)}».`);
          return;
        }
        select(state.id, linesFor(state.id)[0]?.id);
      }, 'node-head');
      identify(head, `state:${state.id}`);
      const role = state.external ? 'Salida al juego' : (state.id === project.entry ? 'Inicio' : 'Estado');
      head.append(element('span', 'node-kind', role), element('span', 'node-title', titleOf(state)),
        element('span', 'node-token', state.token || 'Sin token'), element('span', 'node-port'));
      card.append(head);

      for (const line of linesFor(state.id)) {
        const row = element('div', 'node-row');
        row.dataset.line = line.id;
        const choice = button('', () => select(state.id, line.id), 'node-line');
        identify(choice, `line:${line.id}`);
        choice.classList.toggle('active', line.id === selectedLine);
        choice.append(element('span', `line-type ${line.speaker}`, speakerOf(line)), element('span', 'line-caption', captionOf(line)));
        choice.title = displayText(line);
        const port = button('', () => {
          connecting = connecting === line.id ? null : line.id;
          pointer = null;
          renderGraph();
          if (connecting) notice('Selecciona el estado de destino. Pulsa Esc para cancelar.');
        }, 'line-port');
        identify(port, `port:${line.id}`);
        port.setAttribute('aria-label', `Conectar línea ${line.key}`);
        port.setAttribute('aria-pressed', String(connecting === line.id));
        const slot = registrations()[line.slot];
        port.disabled = Boolean(slot?.template && !slot.destinationRange && !newForwardedLine(slot, line));
        port.title = port.disabled ? 'Destino calculado por el código C#' : 'Conectar a un estado';
        row.append(choice, port);
        card.append(row);
      }
      if (!state.external && !linesFor(state.id).length && !linePlacement(state).reason) {
        const add = button('+ Añadir línea', () => addLine(state), 'empty-line');
        identify(add, `add:${state.id}`);
        card.append(add);
      }
      fragment.append(card);
    }

    stage.replaceChildren(fragment);
    board.classList.toggle('is-connecting', Boolean(connecting));
    replacement?.focus({ preventScroll: true });
    applyCamera();
  }

  function applyCamera() {
    stage.style.transform = `translate(${camera.x}px, ${camera.y}px) scale(${camera.scale})`;
    $('zoom-value').value = `${Math.round(camera.scale * 100)}%`;
    draw();
  }

  function draw() {
    const width = board.clientWidth;
    const height = board.clientHeight;
    if (!width || !height) return;
    const density = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(width * density) || canvas.height !== Math.round(height * density)) {
      canvas.width = Math.round(width * density);
      canvas.height = Math.round(height * density);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    }
    context.setTransform(density, 0, 0, density, 0, 0);
    context.clearRect(0, 0, width, height);
    const interval = 23 * Math.max(.65, camera.scale);
    const offset = value => (value % interval + interval) % interval;
    context.fillStyle = '#414438';
    for (let x = offset(camera.x); x < width; x += interval) {
      for (let y = offset(camera.y); y < height; y += interval) context.fillRect(x, y, 1.15, 1.15);
    }

    const nodes = new Map([...stage.children].map(card => [card.dataset.state, card]));
    const rows = new Map([...stage.querySelectorAll('[data-line]')].map(row => [row.dataset.line, row]));
    const x = value => camera.x + value * camera.scale;
    const y = value => camera.y + value * camera.scale;
    const from = (card, row) => ({ x: x(card.offsetLeft + card.offsetWidth), y: y(card.offsetTop + row.offsetTop + row.offsetHeight / 2) });
    context.lineWidth = 1.65;
    context.lineCap = 'round';
    const ordered = [...project.lines].sort((a, b) => Number(a.id === selectedLine) - Number(b.id === selectedLine));
    for (const line of ordered) {
      const source = nodes.get(line.source);
      const destination = nodes.get(line.destination);
      const row = rows.get(line.id);
      if (!source || !destination || !row) continue;
      const start = from(source, row);
      const head = destination.querySelector('.node-head');
      const endX = x(destination.offsetLeft);
      const endY = y(destination.offsetTop + head.offsetHeight / 2);
      const isReturn = destination.offsetLeft < source.offsetLeft - 8;
      const isVertical = Math.abs(destination.offsetLeft - source.offsetLeft) <= 8;
      const isActive = selectedLine === line.id;
      const color = destination.classList.contains('external') ? '#9182ac' : (isReturn ? '#849871' : '#6c7664');
      context.strokeStyle = isActive ? '#f3ba73' : color;
      context.fillStyle = context.strokeStyle;
      context.setLineDash(isReturn ? [5, 5] : []);
      context.beginPath();
      context.moveTo(start.x, start.y);
      if (isVertical || isReturn) {
        const sameState = source === destination;
        const bottom = y(source.offsetTop + source.offsetHeight);
        const lane = sameState ? bottom + 17 * camera.scale : Math.max(start.y, bottom + 10 * camera.scale);
        const left = endX - (isReturn ? 21 : 15) * camera.scale;
        const right = start.x + 16 * camera.scale;
        context.bezierCurveTo(right, start.y, right, lane, right, lane);
        context.lineTo(left, lane);
        context.bezierCurveTo(left, lane, left, endY, endX, endY);
      } else {
        const obstacles = [...nodes.values()].filter(card => x(card.offsetLeft) >= start.x
          && x(card.offsetLeft + card.offsetWidth) <= endX);
        const isBlocked = obstacles.some(card => y(card.offsetTop) < Math.max(start.y, endY)
          && y(card.offsetTop + card.offsetHeight) > Math.min(start.y, endY));
        if (isBlocked) {
          const lane = Math.max(start.y, endY, ...obstacles.map(card => y(card.offsetTop + card.offsetHeight))) + 31 * camera.scale;
          const left = start.x + 25 * camera.scale;
          const right = endX - 25 * camera.scale;
          context.bezierCurveTo(left, start.y, left, lane, left, lane);
          context.lineTo(right, lane);
          context.bezierCurveTo(right, lane, right, endY, endX, endY);
        } else {
          const offset = Math.max(25 * camera.scale, (endX - start.x) / 2);
          context.bezierCurveTo(start.x + offset, start.y, endX - offset, endY, endX, endY);
        }
      }
      context.stroke();
      context.setLineDash([]);
      context.beginPath();
      context.moveTo(endX - 4 * camera.scale, endY);
      context.lineTo(endX - 10 * camera.scale, endY - 3.2 * camera.scale);
      context.lineTo(endX - 10 * camera.scale, endY + 3.2 * camera.scale);
      context.fill();
    }

    const line = findLine(connecting);
    if (line && pointer) {
      const start = from(nodes.get(line.source), rows.get(line.id));
      context.strokeStyle = '#f3ba73';
      context.setLineDash([5, 5]);
      context.beginPath();
      context.moveTo(start.x, start.y);
      context.lineTo(pointer.x, pointer.y);
      context.stroke();
      context.setLineDash([]);
    }
  }

  function fit() {
    if (!stage.children.length) return;
    const cards = [...stage.children];
    const left = Math.min(...cards.map(card => card.offsetLeft));
    const right = Math.max(...cards.map(card => card.offsetLeft + card.offsetWidth));
    const top = Math.min(...cards.map(card => card.offsetTop));
    const bottom = Math.max(...cards.map(card => card.offsetTop + card.offsetHeight));
    const width = board.clientWidth;
    const height = board.clientHeight;
    camera.scale = clamp(Math.min((width - 95) / (right - left), (height - 122) / (bottom - top)), .06, 1.1);
    camera.x = (width - (right - left) * camera.scale) / 2 - left * camera.scale;
    camera.y = (height - (bottom - top) * camera.scale) / 2 - top * camera.scale;
    applyCamera();
  }

  function focusOnSelection() {
    const card = [...stage.children].find(node => node.dataset.state === selectedState);
    if (!card || camera.scale >= .8) return;
    camera.scale = .8;
    camera.x = (board.clientWidth - card.offsetWidth * camera.scale) / 2 - card.offsetLeft * camera.scale;
    camera.y = (board.clientHeight - card.offsetHeight * camera.scale) / 2 - card.offsetTop * camera.scale;
    applyCamera();
  }

  function zoom(factor, centerX = board.clientWidth / 2, centerY = board.clientHeight / 2) {
    const scale = clamp(camera.scale * factor, .06, 2.2);
    const ratio = scale / camera.scale;
    camera.x = centerX - (centerX - camera.x) * ratio;
    camera.y = centerY - (centerY - camera.y) * ratio;
    camera.scale = scale;
    applyCamera();
  }

  function field(label, control) {
    const wrapper = element('div', 'field');
    const caption = element('label', '', label);
    control.id = `edit-field-${++nextField}`;
    caption.htmlFor = control.id;
    wrapper.append(caption, control);
    return wrapper;
  }

  function textField(label, target, property, options = {}) {
    const input = element(options.multiline ? 'textarea' : 'input', options.mono ? 'mono' : '');
    input.value = target[property] ?? '';
    input.maxLength = options.max ?? 180;
    input.spellcheck = Boolean(options.multiline) && !options.mono;
    input.readOnly = Boolean(options.readOnly);
    if (options.placeholder) input.placeholder = options.placeholder;
    if (options.numeric) input.inputMode = 'numeric';
    input.addEventListener('input', () => {
      target[property] = options.raw ? input.value : input.value.trim();
      if (property === 'title') inspector.querySelector('.inspector-heading').textContent = titleOf(target);
      if (property === 'text') inspector.querySelector('.inspector-lines .active span:last-child').textContent = captionOf(target);
      change();
      options.onInput?.();
    });
    return field(label, input);
  }

  function selectField(label, value, options, update, disabled = false) {
    const control = element('select');
    for (const [key, title] of options) {
      const option = element('option', '', title);
      option.value = key;
      control.append(option);
    }
    control.value = value;
    control.disabled = disabled;
    control.addEventListener('change', () => {
      if (update(control.value) === false) { control.value = value; return; }
      value = control.value;
      change();
    });
    return field(label, control);
  }

  function linkedSources(state, source = project) {
    const token = state.token;
    const engineTokens = ['start', 'close_window', 'hero_main_options', 'lord_start', 'lord_pretalk', 'quest_discuss', 'issue_classic_quest_start'];
    if (!token || engineTokens.includes(token) || token.startsWith('cq_forge_')) return [];
    function matchesTemplate(template, value) {
      if (!template.includes('$role$') || value.includes('$role$')) return false;
      const [prefix, suffix] = template.split('$role$');
      return value.startsWith(prefix) && value.endsWith(suffix)
        && /^[a-z]+$/.test(value.slice(prefix.length, value.length - suffix.length));
    }
    const matches = [];
    for (const candidate of opened) {
      if (candidate === source) continue;
      for (const target of candidate.states) {
        if (target.external) continue;
        if (target.token === token || matchesTemplate(token, target.token)
          || matchesTemplate(target.token, token)) matches.push({ candidate, target });
      }
    }
    return matches;
  }

  function textDescriptor(line, resolved = lineReference(line)) {
    if (!line.computedText) return { id: line.localization === '!' ? '' : line.localization, fallback: line.text };
    return resolved && StoryContent.currentText(resolved.file, resolved.reference);
  }

  function lineVariants(line, source = project) {
    if (!line.computedText || !source.csharp) return null;
    if (!savedReferences.has(source.csharp)) {
      savedReferences.set(source.csharp, CSharpDialogue.localizationReferences(source.csharp));
    }
    return resolveVariants(savedReferences.get(source.csharp).get(line.id), source.csharp);
  }

  function lineReference(line, source) {
    return selectedVariant(lineVariants(line, source));
  }

  function resolveVariants(reference, file, owner = '', visited = new Set()) {
    while (reference?.member) {
      const name = reference.member;
      const key = name + ':' + (reference.arity ?? 'field');
      const qualified = owner ? owner + '.' + key : key;
      const entry = findTextMember(textMembers.get(qualified) ?? textMembers.get(key), file);
      if (!entry || visited.has(entry)) return null;
      visited.add(entry);
      owner = entry.owner;
      file = entry.file;
      reference = entry.reference;
    }
    if (reference?.condition) {
      return { condition: reference.condition,
        whenTrue: resolveVariants(reference.whenTrue, file, owner, new Set(visited)),
        whenFalse: resolveVariants(reference.whenFalse, file, owner, new Set(visited)) };
    }
    return reference ? { reference, file } : null;
  }

  function selectedVariant(variant) {
    while (variant?.condition) variant = textConditions.has(variant.condition) ? variant.whenTrue : variant.whenFalse;
    return variant;
  }

  function variantConditions(variant, getText, names = new Set()) {
    if (variant?.condition) {
      names.add(variant.condition);
      variantConditions(variant.whenTrue, getText, names);
      variantConditions(variant.whenFalse, getText, names);
    } else if (getText) {
      for (const name of BannerlordText.conditions(getText(variant))) names.add(name);
    }
    return names;
  }

  function findTextMember(matches = [], file) {
    if (matches.length < 2) return matches[0];
    const local = matches.filter(entry => entry.file === file);
    if (local.length) matches = local;
    if (matches.length > 1 && file.path) {
      const directory = file.path.split('/').slice(0, -1);
      let best = -1;
      let nearest = [];
      for (const entry of matches) {
        const candidate = entry.file.path?.split('/').slice(0, -1) ?? [];
        let shared = 0;
        while (shared < candidate.length && candidate[shared] === directory[shared]) shared++;
        if (shared > best) { best = shared; nearest = []; }
        if (shared === best) nearest.push(entry);
      }
      matches = nearest;
    }
    const first = matches[0];
    if (matches.length === 1 || matches.every(({ reference }) => !reference.member && !reference.condition
      && reference.id === first.reference.id && reference.fallback === first.reference.fallback)) return first;
    return null;
  }

  function xmlText(line, descriptor = textDescriptor(line)) {
    const ids = new Set();
    if (descriptor?.id) ids.add(descriptor.id);
    const variable = descriptor?.fallback.match(/^\{([A-Z0-9_]+)\}$/)?.[1];
    if (variable) {
      for (const code of [line.condition, line.consequence]) {
        const pattern = /SetTextVariable\(\s*"([A-Z0-9_]+)"\s*,\s*(?:[A-Za-z_]\w*\.)+(?:Get\w+|FindText)\(\s*"([A-Za-z0-9_.-]+)"/g;
        for (const match of code.matchAll(pattern)) {
          if (match[1] === variable) ids.add(match[2]);
        }
      }
    }
    const matches = [];
    for (const id of ids) {
      matches.push(...(translations.get(id) ?? []));
      matches.push(...(xmlVariants.get(id) ?? []));
    }
    return [...new Set(matches)].sort((a, b) => Number(b.language === language) - Number(a.language === language));
  }

  function displayEntry(entries, descriptor) {
    const localized = entries.find(entry => entry.language === language) ?? entries.find(entry => !entry.language);
    if (localized || descriptor?.fallback) return localized;
    return entries.find(entry => entry.language === 'English') ?? entries[0];
  }

  function rawLineText(line, resolved = lineReference(line)) {
    const descriptor = textDescriptor(line, resolved);
    const entry = displayEntry(xmlText(line, descriptor), descriptor);
    return entry?.text ?? (descriptor?.fallback || (descriptor?.id ? `{=${descriptor.id}}` : line.text));
  }

  function displayText(line, source) {
    const reference = lineReference(line, source);
    return BannerlordText.render(rawLineText(line, reference), textConditions);
  }

  function refreshTextViews() {
    renderGraph();
    for (const choice of inspector.querySelectorAll('.inspector-lines [data-line-choice]')) {
      const line = findLine(choice.dataset.lineChoice);
      if (line) choice.lastElementChild.textContent = captionOf(line);
    }
    const shown = inspector.querySelector('[data-shown-text]');
    const line = findLine(selectedLine);
    if (shown && line) shown.value = displayText(line);
    for (const preview of document.querySelectorAll('[data-conditional-preview]')) textPreviews.get(preview)?.();
    for (const toggle of document.querySelectorAll('[data-text-condition]')) toggle.checked = textConditions.has(toggle.dataset.textCondition);
  }

  function textConditionControls(names, onChange, expanded = true) {
    if (!names.size) return null;
    const details = element('details', 'preview-conditions');
    details.open = expanded;
    const list = element('div', 'condition-list');
    for (const name of names) {
      const label = element('label', 'mono');
      const toggle = element('input');
      toggle.type = 'checkbox';
      toggle.dataset.textCondition = name;
      toggle.checked = textConditions.has(name);
      toggle.addEventListener('change', () => {
        if (toggle.checked) textConditions.add(name);
        else textConditions.delete(name);
        onChange?.(name);
        if (modal.open && !inspector.contains(details)) renderInspector();
        refreshTextViews();
      });
      label.append(toggle, document.createTextNode(` ${name}`));
      list.append(label);
    }
    details.append(element('summary', '', 'Condiciones del texto'), list);
    return details;
  }

  function conditionalPreview(getText) {
    const preview = element('div', 'conditional-preview');
    preview.dataset.conditionalPreview = '';
    const result = element('p', 'preview-line');
    let signature;
    function update() {
      const raw = getText();
      const names = BannerlordText.conditions(raw);
      const next = JSON.stringify([...names]);
      preview.hidden = !names.size;
      if (next !== signature) {
        const controls = textConditionControls(names);
        preview.replaceChildren(...(controls ? [controls, result] : []));
        signature = next;
      }
      result.textContent = BannerlordText.render(raw, textConditions);
    }
    textPreviews.set(preview, update);
    update();
    return { preview, update };
  }

  function catalogField(entry, primary, updateView) {
    const input = element('textarea');
    input.value = entry.text;
    input.readOnly = !entry.span || xmlDrafts.has(entry.catalog);
    input.spellcheck = true;
    const label = primary ? 'Texto XML' : `Texto XML · ${entry.language || 'Sin idioma'} · ${entry.id}`;
    const wrapper = field(label, input);
    wrapper.classList.add('catalog-field');
    wrapper.append(element('small', 'muted mono', [entry.id, entry.language, entry.catalog.path ?? entry.filename].filter(Boolean).join(' · ')));
    if (primary) wrapper.append(element('small', 'muted', 'El cambio se aplica a todas las líneas que usan esta entrada.'));
    if (!entry.span) wrapper.append(element('small', 'muted', 'El atributo de texto se muestra en modo de lectura.'));
    if (xmlDrafts.has(entry.catalog)) wrapper.append(element('small', 'muted', 'Aplica o descarta el borrador de XML completo para editar esta entrada.'));
    wrapper.append(conditionalPreview(() => entry.text).preview);
    input.addEventListener('input', () => {
      try {
        updateCatalogText(entry, input.value);
      } catch (error) {
        input.value = entry.text;
        notice(error.message);
        return;
      }
      metadata();
      refreshTextViews();
      updateView?.();
    });
    return wrapper;
  }

  function updateCatalogText(entry, value) {
    if (xmlDrafts.has(entry.catalog)) throw new Error('Aplica o descarta el borrador de XML completo.');
    entry.update(value);
    dirtyCatalogs.add(entry.catalog);
  }

  function animationSources(line, entries, displayed) {
    function xmlSource(entry) {
      return { label: [entry.language || 'Sin idioma', entry.id, entry.catalog.filename].join(' · '),
        read: () => entry.text, write: entry.span && !xmlDrafts.has(entry.catalog) ? value => updateCatalogText(entry, value) : null,
        hint: 'El cambio se aplica a los diálogos que usan esta entrada XML.' };
    }
    const sources = displayed ? [xmlSource(displayed)] : [];
    const resolved = lineReference(line);
    if (!line.computedText) {
      sources.push({ label: project.csharp ? 'Texto C# · ' + project.csharp.filename : 'Texto del diálogo', read: () => line.text, max: 10000,
        write(value) { line.text = value; dirtyProjects.add(project); } });
    } else if (resolved?.reference.textRange) {
      const { file, reference } = resolved;
      sources.push({ label: 'Texto C# · ' + file.filename, read: () => StoryContent.currentText(file, reference).fallback, max: 10000,
        write(value) { StoryContent.updateText(file, reference, value); dirtyStoryFiles.add(file); } });
    }
    return sources.concat(entries.filter(entry => entry !== displayed).map(xmlSource));
  }

  function editAnimations(sources) {
    const { types, tags, replace } = BannerlordAnimation;
    const source = element('select');
    for (const [index, item] of sources.entries()) source.add(new Option(item.label, index));
    const type = element('select');
    for (const [key, definition] of Object.entries(types)) type.add(new Option(`${definition.label} [${key}]`, key));
    const choice = element('select');
    const list = element('ul', 'animation-tags');
    const empty = element('p', 'hint', 'Esta versión del texto no tiene etiquetas de animación.');
    const originHint = element('p', 'hint');
    const hint = element('p', 'hint');
    const error = element('p', 'binding-error');
    error.setAttribute('role', 'alert');
    const target = () => sources[Number(source.value)];

    function applyText(text) {
      try {
        const item = target();
        if (text === item.read()) return;
        if (item.max && text.length > item.max) throw new Error('El texto supera el límite de 10 000 caracteres.');
        item.write(text);
        metadata();
        refreshTextViews();
        renderInspector();
        refresh();
      } catch (failure) { error.textContent = failure.message; }
    }

    const apply = button('Añadir etiqueta', () => {
      const text = target().read();
      const existing = tags(text).find(tag => tag.type === type.value);
      applyText(existing ? replace(text, existing, choice.value) : `${text}[${type.value}:${choice.value}]`);
    }, 'primary');

    function refresh(resetChoice = false) {
      const item = target();
      const text = item.read();
      const current = tags(text);
      const selected = type.value;
      const active = current.filter(tag => tag.type === selected);
      const posture = current.filter(tag => tag.type === 'ib');
      const gestures = current.filter(tag => tag.type === 'rb');
      const knownPosture = posture.length > 0 && posture.every(tag => Object.hasOwn(types.ib.choices, tag.value));
      const blocked = selected === 'rb' && !knownPosture ? 'Para añadir un gesto, elige primero una postura corporal del catálogo.'
        : selected === 'ib' && gestures.some(tag => !Object.hasOwn(types.rb.choices, tag.value))
          ? 'Quita el gesto personalizado antes de elegir una postura del catálogo.'
          : active.length > 1 ? 'Hay varias etiquetas de este tipo. Puedes quitar cada una por separado.' : '';
      const value = resetChoice ? active[0]?.value : choice.value || active[0]?.value;
      const choices = Object.entries(types[selected].choices);
      choice.replaceChildren(new Option('Selecciona una animación', ''), ...choices.map(([id, label]) => new Option(`${label} · ${id}`, id)));
      choice.value = choices.some(([id]) => id === value) ? value : '';
      choice.disabled = !item.write || Boolean(blocked);
      type.disabled = !item.write;
      apply.textContent = active.length ? 'Sustituir etiqueta' : 'Añadir etiqueta';
      apply.disabled = choice.disabled || !choice.value || active[0]?.value === choice.value;
      originHint.textContent = item.write ? item.hint ?? '' : 'Esta versión del texto está en modo de lectura.';
      originHint.hidden = !originHint.textContent;
      hint.textContent = blocked || ({
        ib: 'Postura de pie. En una escena con el PNJ sentado o montado, el juego puede usar la postura de la escena.',
        rb: 'Se reproduce una vez. La postura activa determina la variante del gesto.',
        if: 'Si la línea también tiene una reacción facial [rf], el juego reproduce esa reacción.',
        rf: 'Se reproduce una vez y tiene prioridad sobre la expresión facial en bucle [if].',
      })[selected];
      list.replaceChildren(...current.map(tag => {
        const syntax = `[${tag.type}:${tag.value}]`;
        const row = element('li');
        const label = element('div');
        const definition = types[tag.type];
        const description = Object.hasOwn(definition.choices, tag.value) ? definition.choices[tag.value] : definition.label;
        label.append(element('code', '', syntax), element('small', 'muted', description));
        const remove = button('Quitar', () => applyText(replace(text, tag)), 'quiet danger');
        remove.setAttribute('aria-label', 'Quitar ' + syntax);
        remove.disabled = !item.write;
        row.append(label, remove);
        return row;
      }));
      list.hidden = !current.length;
      empty.hidden = Boolean(current.length);
      error.textContent = '';
    }

    source.addEventListener('change', () => refresh(true));
    type.addEventListener('change', () => refresh(true));
    choice.addEventListener('change', () => {
      const current = tags(target().read()).find(tag => tag.type === type.value);
      apply.disabled = !choice.value || current?.value === choice.value;
    });
    const actions = element('div', 'modal-actions');
    actions.append(button('Cerrar', () => modal.close()), apply);
    refresh(true);
    openModal('Animaciones del PNJ', field('Versión del texto', source), originHint, list, empty,
      field('Tipo de etiqueta', type), field('Animación', choice), hint, error, actions);
  }

  function renderInspector() {
    const state = findState(selectedState);
    if (!state) {
      inspector.replaceChildren(element('p', 'hint', 'Selecciona un estado del lienzo o añade uno nuevo.'));
      return;
    }
    const line = findLine(selectedLine);
    const section = element('div');
    const role = state.external ? 'Salida al juego' : (state.id === project.entry ? 'Inicio de la vista previa' : 'Estado del diálogo');
    const slots = registrations();
    const templateState = project.lines.some(option => (option.source === state.id || option.destination === state.id)
      && slots[option.slot]?.template && !newForwardedLine(slots[option.slot], option));
    section.append(element('p', 'inspector-caption', role), element('h2', 'inspector-heading', titleOf(state)),
      textField('Nombre', state, 'title', { max: 100, raw: true }),
      textField('Token de Bannerlord', state, 'token', { mono: true, readOnly: templateState }));

    const links = linkedSources(state);
    if (links.length) {
      const list = element('div', 'source-links');
      list.append(element('p', 'inspector-caption', 'Continuaciones en otros archivos'));
      for (const { candidate, target } of links) {
        list.append(button(`${candidate.name} · ${target.token}`, () => load(candidate, target.id)));
      }
      section.append(list);
    }

    if (state.external) {
      section.append(element('p', 'hint', 'Bannerlord continúa desde este token. Usa close_window para cerrar la conversación.'));
    } else {
      const heading = element('div', 'section-bar');
      heading.append(element('h3', '', 'Líneas'), actionButton('+ Añadir línea', () => addLine(state), '', linePlacement(state).reason));
      const list = element('div', 'inspector-lines');
      for (const option of linesFor(state.id)) {
        const choice = button('', () => {
          select(state.id, option.id);
          inspector.querySelector('.inspector-lines .active')?.focus();
        }, option.id === line?.id ? 'active' : '');
        choice.dataset.lineChoice = option.id;
        choice.append(element('span', `line-type ${option.speaker}`, speakerOf(option)), element('span', '', captionOf(option)));
        list.append(choice);
      }
      section.append(heading, list);
      if (line?.source === state.id) section.append(lineEditor(line));
    }

    const actions = element('div', 'inspector-actions');
    if (!state.external && state.id !== project.entry) {
      actions.append(button('Marcar como inicio', () => { project.entry = state.id; change(); renderInspector(); }, 'quiet'));
    }
    actions.append(actionButton('Eliminar estado', () => deleteState(state), 'quiet danger', stateDeletionReason(state)));
    section.append(actions);
    const scroll = inspector.scrollTop;
    inspector.replaceChildren(section);
    inspector.scrollTop = scroll;
  }

  function lineEditor(line) {
    const container = element('div', 'line-edit');
    const destinations = project.states.map(state => [state.id, `${titleOf(state)}${state.external ? ' · Salida' : ''}`]);
    const destination = findState(line.destination) ? line.destination : '';
    const slot = registrations()[line.slot];
    const template = Boolean(slot?.template);
    const newLocal = newForwardedLine(slot, line);
    const writer = newLocal ? slot.writers?.find(writer => writer.speaker === line.speaker) : null;
    const resolved = lineReference(line);
    const descriptor = textDescriptor(line, resolved);
    const topicText = slot?.origin === 'RegisterTopic' && resolved?.reference.textRange;
    const xml = xmlText(line, descriptor);
    const displayed = displayEntry(xml, descriptor);
    const primary = displayed && (displayed.language === language || !displayed.language) ? displayed : null;
    const shown = displayText(line);
    const sources = animationSources(line, xml, displayed);
    const animations = actionButton('Animaciones del PNJ', () => editAnimations(sources), '',
      sources.length ? '' : 'La línea usa un texto calculado que no se puede editar desde aquí.');
    animations.classList.add('animation-action');
    animations.hidden = line.speaker !== 'npc';
    const variations = textConditionControls(variantConditions(lineVariants(line)), name => {
      renderInspector();
      [...inspector.querySelectorAll('[data-text-condition]')].find(toggle => toggle.dataset.textCondition === name)?.focus();
    });
    if (variations) container.append(variations);
    const preview = primary ? null : conditionalPreview(() => rawLineText(line));
    if (primary) {
      container.append(catalogField(primary, true));
    } else if (preview.preview.hidden && ((line.computedText && descriptor && !topicText) || (descriptor?.id && shown !== line.text))) {
      const visibleText = textField('Texto mostrado', { text: shown }, 'text', { multiline: true, readOnly: true });
      visibleText.querySelector('textarea').dataset.shownText = '';
      container.append(visibleText);
    }
    if (topicText) {
      const input = element('textarea');
      input.value = descriptor.fallback;
      input.maxLength = 10000;
      input.addEventListener('input', () => {
        StoryContent.updateText(resolved.file, resolved.reference, input.value);
        dirtyStoryFiles.add(resolved.file);
        metadata();
        refreshTextViews();
      });
      container.append(field('Texto C#', input));
    } else {
      container.append(textField(line.computedText ? 'Referencia C#' : 'Texto', line, 'text', {
        max: 10000, raw: true, multiline: true, readOnly: line.computedText, placeholder: 'Escribe lo que dirá el personaje', onInput: preview?.update,
      }));
    }
    container.append(
      ...(preview ? [preview.preview] : []),
      animations,
      selectField('Quién habla', line.speaker, [['player', 'Jugador'], ['npc', 'PNJ']].filter(([speaker]) =>
        !newLocal || slot.writers?.some(writer => writer.speaker === speaker)), value => {
        if (newLocal) {
          const next = slot.writers.find(writer => writer.speaker === value);
          if (['condition', 'consequence', 'clickable'].some(key => line[key] && !next.callbacks[key])) {
            notice(`Quita los delegados que ${next.name} no admite antes de cambiar quién habla.`);
            return false;
          }
          line.priority = next.priority;
        }
        line.speaker = value;
        animations.hidden = value !== 'npc';
        if (newLocal) { renderInspector(); inspector.querySelector('[data-speaker]')?.focus({ preventScroll: true }); return; }
        const type = inspector.querySelector('.inspector-lines .active .line-type');
        type.className = `line-type ${line.speaker}`;
        type.textContent = speakerOf(line);
      }, (template && !newLocal) || line.repeat || (newLocal && slot.writers?.length < 2)),
      selectField('Destino', destination, [['', 'Sin destino'], ...destinations], value => { line.destination = value; }, template && !slot.destinationRange && !newLocal),
    );
    container.querySelector('select').dataset.speaker = '';
    if (!line.computedText || referenceTarget(lineReference(line), line.key)) {
      container.append(button('Vincular localización', () => bindLocalization(lineTarget(line))));
    }
    if (newLocal && writer) container.append(element('p', 'hint', `Se añadirá una llamada a ${writer.name} junto a la línea ${slot.lineNumber}.`));
    else if (slot?.kind === 'forwarded') container.append(element('p', 'hint', `Llamada a ${slot.origin} · línea ${slot.lineNumber}.`));
    else if (slot?.kind === 'issue-text') container.append(element('p', 'hint', `Oferta de misión de Bannerlord · ${slot.origin}.`));
    else if (template) container.append(element('p', 'hint', 'Los tokens de esta plantilla se calculan al registrar el diálogo.'));
    if (line.repeat) container.append(element('p', 'hint', 'Bannerlord repite esta opción para cada elemento elegible.'));
    const persuasion = persuasionForLine(line);
    if (persuasion) container.append(button('Ver persuasión', () => showStory('persuasion', persuasion)));
    const otherEntries = xml.filter(entry => entry !== primary);
    if (otherEntries.length) {
      const details = element('details', 'text-catalog');
      details.append(element('summary', '', primary ? 'Otras traducciones y variantes' : 'Textos de los catálogos XML'),
        ...otherEntries.map(entry => catalogField(entry, false)));
      container.append(details);
    }
    const advanced = element('details');
    const readOnlyRegistration = slot?.kind === 'forwarded' || slot?.kind === 'issue-text';
    const callbackOptions = property => ({ max: slot ? 4096 : 240, mono: true, multiline: Boolean(slot),
      readOnly: readOnlyRegistration && !writer?.callbacks[property] });
    advanced.append(element('summary', '', 'Condiciones, acciones e identificadores'),
      textField('Condición', line, 'condition', { ...callbackOptions('condition'), placeholder: 'Ej. CanAcceptRequest' }),
      textField('Consecuencia', line, 'consequence', { ...callbackOptions('consequence'), placeholder: 'Ej. AcceptRequest' }));
    if (slot) {
      advanced.append(textField('Condición de disponibilidad', line, 'clickable', callbackOptions('clickable')));
      if (slot.kind === 'flow') {
        advanced.append(textField('Delegado del hablante', line, 'speakerCallback', callbackOptions('speakerCallback')),
          textField('Delegado del oyente', line, 'listener', callbackOptions('listener')),
          element('p', 'hint', `${slot.origin || 'DialogFlow'} · línea ${slot.lineNumber} · prioridad ${line.priority} en la vista previa.`));
      } else {
        if (!line.repeat) advanced.append(textField('Delegado de persuasión', line, 'persuasion', callbackOptions('persuasion')));
      }
    } else {
      advanced.append(element('p', 'hint', 'Indica métodos C# disponibles en la clase que recibirá el código.'));
    }
    if (slot?.kind !== 'flow') {
      advanced.append(textField('ID de línea', line, 'key', { mono: true, readOnly: template && !newLocal }),
        textField('Prioridad', line, 'priority', { max: 12, numeric: true, readOnly: readOnlyRegistration }));
    }
    const localization = line.computedText
      ? (descriptor?.id ? textField('Clave de traducción', { localization: descriptor.id }, 'localization', { mono: true, readOnly: true }) : null)
      : textField('Clave de traducción', line, 'localization', { mono: true });
    if (localization) advanced.append(localization);
    container.append(advanced);
    if (!template || newLocal || (slot.kind === 'forwarded' && slot.statementEnd)) container.append(button('Eliminar línea', () => {
      confirmAction('Eliminar línea', 'Se eliminará esta línea y su conexión de salida.', () => {
        project.lines = project.lines.filter(item => item !== line);
        select(line.source, linesFor(line.source)[0]?.id);
        change();
      });
    }, 'quiet danger'));
    return container;
  }

  function idFor(prefix, keyFor = id => id) {
    let id;
    do { id = `${prefix}_${++nextId}`; }
    while (project.states.some(state => state.id === id || state.token === id) || project.lines.some(line => line.id === id || line.key === keyFor(id)));
    return id;
  }

  function addState(external) {
    if (project.states.length >= 250) { notice('El proyecto admite hasta 250 estados.'); return; }
    const id = idFor(external ? 'cq_salida' : 'cq_estado');
    const cards = [...stage.children];
    const x = clamp(Math.round((board.clientWidth / 2 - camera.x) / camera.scale - 112), -999_000, 999_000);
    let y = clamp(Math.round((board.clientHeight / 2 - camera.y) / camera.scale - 42), -999_000, 999_000);
    for (;;) {
      const overlap = cards.find(card => x + 239 > card.offsetLeft && x < card.offsetLeft + card.offsetWidth + 14
        && y + 126 > card.offsetTop && y < card.offsetTop + card.offsetHeight + 14);
      if (!overlap) break;
      y = overlap.offsetTop + overlap.offsetHeight + 15;
    }
    const closes = external && !project.states.some(state => state.token === 'close_window');
    const title = closes ? 'Cerrar conversación' : (external ? 'Nueva salida' : 'Nuevo estado');
    const state = { id, token: closes ? 'close_window' : id, x, y, title, external };
    project.states.push(state);
    if (!external && !findState(project.entry)) project.entry = id;
    select(id);
    change();
    const newCard = [...stage.children].find(card => card.dataset.state === id);
    if (camera.y + (y + newCard.offsetHeight) * camera.scale > board.clientHeight - 45) fit();
    inspector.querySelector('input')?.focus({ preventScroll: true });
  }

  function newForwardedLine(slot, line) {
    return slot?.kind === 'forwarded' && line.id !== slot.originalId;
  }

  function linePlacement(state) {
    if (project.lines.length >= 1000) return { reason: 'El proyecto admite hasta 1000 líneas.' };
    if (!project.csharp) return {};
    const available = registrations();
    const canAdd = index => available[index] && (!available[index].template || available[index].writers?.length);
    const selected = findLine(selectedLine);
    const outgoing = linesFor(state.id);
    const attached = outgoing.length ? outgoing : project.lines.filter(line => line.destination === state.id);
    const neighbor = (selected?.source === state.id && canAdd(selected.slot) ? selected : null)
      ?? attached.find(line => canAdd(line.slot));
    if (neighbor) return { slot: neighbor.slot, neighbor };
    if (!attached.length) {
      const slot = canAdd(lastSlot) ? lastSlot : available.findIndex((_, index) => canAdd(index));
      if (slot >= 0) return { slot };
    }
    return { reason: 'El registro C# de este estado no ofrece un lugar seguro para insertar líneas.' };
  }

  function addLine(state) {
    const { slot, neighbor, reason } = linePlacement(state);
    if (reason) { notice(reason); return; }
    const registration = registrations()[slot];
    const writer = registration?.writers?.find(writer => writer.speaker === neighbor?.speaker) ?? registration?.writers?.[0];
    const keyFor = id => writer ? writer.prefix + id + writer.suffix : id;
    const id = idFor('cq_linea', keyFor);
    const speaker = writer?.speaker ?? linesFor(state.id)[0]?.speaker ?? (state.id === project.entry ? 'player' : 'npc');
    const condition = writer?.callbacks.condition && neighbor?.source === state.id ? neighbor.condition : '';
    const line = { id, source: state.id, speaker, destination: '', key: keyFor(id), text: '', localization: '', condition, consequence: '', priority: writer?.priority ?? registration?.lines[0].priority ?? '100' };
    if (registration) line.slot = slot;
    project.lines.push(line);
    select(state.id, id);
    change();
    inspector.querySelector('textarea')?.focus({ preventScroll: true });
  }

  function stateDeletionReason(state) {
    const outgoing = project.lines.some(line => line.source === state.id);
    const incoming = project.lines.some(line => line.destination === state.id && line.source !== state.id);
    if (incoming && outgoing) return 'Para eliminar el estado, desvincula o redirige las líneas que llegan y elimina las líneas que salen.';
    if (incoming) return 'Para eliminar el estado, desvincula o redirige las líneas que llegan.';
    if (outgoing) return 'Para eliminar el estado, elimina antes sus líneas de salida.';
    return '';
  }

  function deleteState(state) {
    if (stateDeletionReason(state)) return;
    confirmAction('Eliminar estado', `Se eliminará «${titleOf(state)}».`, () => {
      if (stateDeletionReason(state)) return;
      project.states = project.states.filter(item => item !== state);
      if (project.entry === state.id) project.entry = project.states.find(item => !item.external)?.id ?? '';
      select(project.entry || project.states[0]?.id, linesFor(project.entry)[0]?.id);
      change();
    });
  }

  function openModal(title, ...children) {
    $('modal-title').textContent = title;
    modalContent.replaceChildren(...children);
    if (!modal.open) modal.showModal();
  }

  function confirmAction(title, message, action) {
    const row = element('div', 'modal-actions');
    const cancel = button('Cancelar', () => modal.close());
    row.append(cancel, button('Confirmar', () => { modal.close(); action(); }, 'primary'));
    openModal(title, element('p', '', message), row);
    cancel.focus();
  }

  function showValidation() {
    const { errors, warnings } = DialogueProject.validate(project);
    if (!errors.length && !warnings.length) {
      openModal('Validación', element('p', '', 'Todas las líneas tienen un destino y son accesibles desde el inicio.'));
      return;
    }
    const list = element('ul', 'error-list');
    list.append(...errors.map(message => element('li', 'error', message)), ...warnings.map(message => element('li', '', message)));
    const summary = errors.length ? 'Corrige los errores para exportar C# o probar el diálogo.' : 'El diálogo se puede exportar. Revisa estos avisos.';
    openModal('Validación', element('p', '', summary), list);
  }

  function download(content, type, filename) {
    const url = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], { type }));
    const link = element('a');
    link.download = filename;
    link.href = url;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function exportFolder() {
    if (showPendingXml()) return;
    const control = $('export-folder');
    const folder = modFolder;
    const replacements = new Map();
    let path;
    control.disabled = true;
    try {
      for (const file of [...opened.map(item => item.csharp).filter(Boolean), ...textSources.filter(file => file.storyEdits?.length)]) {
        if (!folder.entries.has(file.path)) continue;
        path = file.path;
        const source = generateSource(file);
        if (source !== file.source) replacements.set(path, new Blob([source]));
      }
      for (const catalog of catalogs) {
        path = catalog.path;
        if (!path) continue;
        const source = LocalizationCatalog.generate(catalog);
        if (!folder.entries.has(path) || source !== catalog.source) replacements.set(path, new Blob([source]));
      }
      for (const manifest of languageManifests) {
        path = manifest.path;
        if (path && (!folder.entries.has(path) || (manifest.original !== undefined && manifest.original !== manifest.source))) {
          replacements.set(path, new Blob([manifest.source]));
        }
      }
      path = '';
      control.textContent = 'Preparando ZIP…';
      const archive = await ModFolder.archive(folder, replacements);
      download(archive, 'application/zip', `${folder.name}.zip`);
      notice(`Copia del mod descargada · ${replacements.size} ${replacements.size === 1 ? 'archivo modificado' : 'archivos modificados'}.`);
    } catch (error) {
      openModal('No se pudo exportar el mod', element('p', '', [path, error.message].filter(Boolean).join(' · ')));
    } finally {
      control.disabled = false;
      control.textContent = 'Exportar mod (.zip)';
    }
  }

  function generateSource(file, preserveUnchanged = true) {
    const edits = StoryContent.editsFor(file, DialogueProject.csharpString);
    const item = opened.find(item => item.csharp === file);
    return item ? DialogueProject.generate(item, preserveUnchanged, edits) : CSharpDialogue.applyEdits(file.source, edits);
  }

  function exportXml() {
    if (showPendingXml()) return;
    const files = [...catalogs, ...languageManifests];
    if (!files.length) return;
    const choices = element('select');
    const edits = catalogs.map(catalog => LocalizationCatalog.generate(catalog) !== catalog.source);
    const line = findLine(selectedLine);
    const selectedCatalog = line ? displayEntry(xmlText(line), textDescriptor(line))?.catalog : null;
    for (const [index, catalog] of files.entries()) {
      const lang = index < catalogs.length ? LocalizationCatalog.read(catalog).language : LocalizationCatalog.readManifest(catalog).language;
      const label = [catalog.path ?? catalog.filename, lang, edits[index] ? 'Editado' : ''].filter(Boolean).join(' · ');
      const option = element('option', '', label);
      option.value = String(index);
      choices.append(option);
    }
    const selectedIndex = catalogs.indexOf(selectedCatalog);
    const editedIndex = edits.indexOf(true);
    choices.value = String(edits[selectedIndex] ? selectedIndex : (editedIndex >= 0 ? editedIndex : Math.max(0, selectedIndex)));
    const actions = element('div', 'modal-actions');
    actions.append(button('Descargar copia XML', () => {
      const index = Number(choices.value);
      const file = files[index];
      const source = index < catalogs.length ? LocalizationCatalog.generate(file) : file.source;
      download(source, 'application/xml;charset=utf-8', file.filename);
      notice('Archivo XML descargado.');
    }, 'primary'));
    openModal('Exportar XML', field('Archivo XML', choices), actions);
  }

  function applyCatalogChange(catalog) {
    dirtyCatalogs.add(catalog);
    setCatalogs(catalogs);
    metadata();
    renderGraph();
    renderInspector();
  }

  function showPendingXml() {
    const catalog = xmlDrafts.keys().next().value;
    if (!catalog) return false;
    editCatalogs(catalog, 'source');
    notice('Aplica o descarta el borrador de XML antes de guardar o exportar.');
    return true;
  }

  function editCatalogs(selected = catalogs[0], initialView = 'entries', filter = '') {
    if (!catalogs.length) return;
    const choices = element('select');
    for (const [index, catalog] of catalogs.entries()) {
      const option = element('option', '', [catalog.path ?? catalog.filename, LocalizationCatalog.read(catalog).language].filter(Boolean).join(' · '));
      option.value = String(index);
      choices.append(option);
    }
    choices.value = String(Math.max(0, catalogs.indexOf(selected)));
    const catalog = () => catalogs[Number(choices.value)];
    let view = initialView;
    const query = element('input');
    query.type = 'search';
    query.value = filter;
    const keys = element('select');
    const editor = element('div');
    const panel = element('div');
    const entries = element('div');
    entries.append(field('Buscar clave', query), field('Clave', keys), editor);
    function showEntry() {
      const entry = catalogEntries(catalog())[keys.value];
      if (!entry) {
        editor.replaceChildren(element('p', 'muted', 'Ninguna clave coincide con la búsqueda.'));
        return;
      }
      const unavailable = xmlDrafts.has(entry.catalog) ? 'Aplica o descarta el borrador de XML completo.'
        : (!entry.elementRange ? 'Puedes quitar esta entrada desde XML completo.' : '');
      const actions = element('div', 'modal-actions');
      actions.append(actionButton('Eliminar entrada', () => {
        const back = () => editCatalogs(entry.catalog, 'entries', query.value);
        const row = element('div', 'modal-actions');
        const remove = button('Confirmar eliminación', () => {
          try {
            LocalizationCatalog.removeEntry(entry);
            applyCatalogChange(entry.catalog);
            back();
            notice(`Entrada «${entry.id}» eliminada.`);
          } catch (error) { notice(error.message); }
        }, 'danger');
        row.append(button('Volver', back), remove);
        const info = element('p', '', `Se quitará «${entry.id}» de «${entry.catalog.path ?? entry.filename}».`);
        const inDialog = opened.some(item => item.lines.some(line => line.localization === entry.id));
        openModal('Eliminar entrada', info, ...(inDialog ? [element('p', 'hint', 'Hay diálogos que todavía usan esta clave.')] : []), row);
      }, 'danger', unavailable));
      editor.replaceChildren(catalogField(entry, false), actions);
    }
    function filterKeys() {
      const pattern = query.value.trim().toLowerCase();
      const options = document.createDocumentFragment();
      for (const [index, entry] of catalogEntries(catalog()).entries()) {
        if (pattern && !entry.id.toLowerCase().includes(pattern)) continue;
        const option = element('option', '', entry.id);
        option.value = String(index);
        options.append(option);
      }
      keys.replaceChildren(options);
      keys.disabled = !keys.options.length;
      showEntry();
    }

    function sourceEditor() {
      const file = catalog();
      const source = LocalizationCatalog.generate(file);
      const normalized = source.replace(/\r\n?/g, '\n');
      const input = element('textarea', 'mono raw-xml');
      input.value = xmlDrafts.get(file) ?? normalized;
      input.maxLength = 3_000_000;
      input.spellcheck = false;
      const status = element('p', 'binding-error');
      status.setAttribute('role', 'alert');
      const actions = element('div', 'modal-actions');
      const apply = button('Aplicar XML', () => {
        try {
          const text = source.includes('\r\n') ? input.value.replaceAll('\n', '\r\n') : input.value;
          LocalizationCatalog.replaceSource(file, text);
          xmlDrafts.delete(file);
          applyCatalogChange(file);
          editCatalogs(file, 'source', query.value);
          notice('XML aplicado.');
        } catch (error) { status.textContent = error.message; }
      }, 'primary');
      const discard = button('Descartar borrador', () => {
        xmlDrafts.delete(file);
        metadata();
        renderInspector();
        sourceEditor();
      });
      function updateDraft() {
        const wasPending = xmlDrafts.has(file);
        const pending = input.value !== normalized;
        if (pending) xmlDrafts.set(file, input.value);
        else xmlDrafts.delete(file);
        apply.disabled = discard.disabled = !pending;
        status.textContent = '';
        if (wasPending !== pending) {
          metadata();
          renderInspector();
        }
      }
      input.addEventListener('input', updateDraft);
      updateDraft();
      actions.append(discard, apply);
      panel.replaceChildren(field('Código XML', input), status, actions);
    }

    const tabs = element('div', 'story-tabs');
    const byEntry = button('Entradas', () => { view = 'entries'; renderView(); });
    const bySource = button('XML completo', () => { view = 'source'; renderView(); });
    tabs.append(byEntry, bySource);
    function renderView() {
      const raw = view === 'source';
      byEntry.classList.toggle('primary', !raw);
      bySource.classList.toggle('primary', raw);
      byEntry.setAttribute('aria-pressed', String(!raw));
      bySource.setAttribute('aria-pressed', String(raw));
      if (raw) sourceEditor();
      else {
        panel.replaceChildren(entries);
        filterKeys();
      }
    }
    choices.addEventListener('change', renderView);
    query.addEventListener('input', filterKeys);
    keys.addEventListener('change', showEntry);
    renderView();
    openModal('Catálogos XML', field('Catálogo', choices), tabs, panel);
  }

  function referenceTarget(resolved, name, wrap) {
    if (!resolved) return null;
    const { file, reference } = resolved;
    const current = StoryContent.currentText(file, reference);
    if (!reference.textRange && !current.id) return null;
    const setKey = reference.textRange ? id => {
      if (id === current.id && !wrap) return;
      StoryContent.updateText(file, reference, current.fallback, id, wrap);
      dirtyStoryFiles.add(file);
    } : null;
    return { name, id: current.id, text: current.fallback, setKey };
  }

  function lineTarget(line) {
    if (line.computedText) return referenceTarget(lineReference(line), line.key);
    return { name: line.key, id: line.localization === '!' ? '' : line.localization, text: line.text, setKey(id) {
      if (line.localization === id) return;
      line.localization = id;
      dirtyProjects.add(project);
    } };
  }

  function slug(value) {
    return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  }

  function suggestedKey(target) {
    if (target.id) return target.id;
    const name = slug(modFolder?.name ?? project.name) || 'dialogue';
    const base = `${name.slice(0, 45)}_${slug(target.name).slice(0, 65) || 'texto'}`;
    const used = new Set(translations.keys());
    for (const item of opened) for (const line of item.lines) if (line.localization) used.add(line.localization);
    for (const file of [...opened.map(item => item.csharp).filter(Boolean), ...textSources]) {
      for (const match of file.source.matchAll(/\{=([A-Za-z0-9_.-]+)\}/g)) used.add(match[1]);
      for (const edit of file.storyEdits ?? []) if (edit.localization) used.add(edit.localization);
    }
    let key = base;
    for (let suffix = 2; used.has(key); suffix++) key = `${base}_${suffix}`;
    return key;
  }

  function localizationPath(path) {
    const match = /^((?:[^/]+\/)*ModuleData\/Languages)\/(.+\.xml)$/i.exec(path ?? '');
    return match ? { base: match[1], relative: match[2] } : null;
  }

  function defaultCatalogPath(lang) {
    const knownPaths = [...catalogs, ...languageManifests].map(file => file.path).filter(Boolean);
    const locations = knownPaths.map(path => localizationPath(path)).filter(Boolean);
    const module = modFolder && [...modFolder.candidates].map(file => file.webkitRelativePath)
      .filter(path => /\/SubModule\.xml$/i.test(path)).sort((a, b) => a.split('/').length - b.split('/').length)[0];
    const base = locations[0]?.base ?? (module ? module.replace(/SubModule\.xml$/i, 'ModuleData/Languages')
      : `${modFolder ? modFolder.name + '/' : ''}ModuleData/Languages`);
    const other = catalogs.find(file => localizationPath(file.path)?.base === base && LocalizationCatalog.read(file).language === lang);
    const manifest = languageManifests.find(file => localizationPath(file.path)?.base === base && LocalizationCatalog.readManifest(file).language === lang);
    const configured = localizationPath(other?.path ?? manifest?.path)?.relative.split('/');
    const known = { 'Español (LA)': 'SP', 'Français': 'FR', Deutsch: 'DE', Italiano: 'IT', 'Português (BR)': 'BR',
      'Русский': 'RU', 'Polski': 'PL', 'Türkçe': 'TR', '日本語': 'JP', '한국어': 'KO', '简体中文': 'CNs', '繁體中文': 'CNt' };
    const languageFolder = Object.hasOwn(known, lang) ? known[lang] : slug(lang).slice(0, 12).toUpperCase();
    const directory = lang === 'English' ? '' : `${(configured?.length > 1 ? configured[0] : languageFolder) || 'LANG'}/`;
    const name = `std_${slug(modFolder?.name ?? project.name).slice(0, 45) || 'mod'}_dialogue_editor`;
    let path = `${base}/${directory}${name}.xml`;
    const used = new Set([...knownPaths, ...(modFolder?.entries.keys() ?? [])].map(value => value.toLowerCase()));
    for (let suffix = 2; used.has(path.toLowerCase()); suffix++) path = `${base}/${directory}${name}_${suffix}.xml`;
    return modFolder ? path.slice(modFolder.name.length + 1) : path;
  }

  function newCatalogLocation(path) {
    path = path.trim().replaceAll('\\', '/');
    if (path.length > 500 || path.split('/').some(part => !part || /^\s|[.\s]$|[\x00-\x1F<>:"|?*]/.test(part)
      || /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part)) || !localizationPath(path) || /\/language_data\.xml$/i.test(path)) {
      throw new Error('Usa una ruta XML dentro de ModuleData/Languages, con un nombre distinto de language_data.xml.');
    }
    const full = modFolder ? `${modFolder.name}/${path}` : path;
    const destination = full.toLowerCase();
    const paths = [...catalogs.map(file => file.path), ...(modFolder?.entries.keys() ?? [])];
    if (paths.some(value => {
      const existing = value?.toLowerCase();
      return existing && (existing === destination || destination.startsWith(existing + '/') || existing.startsWith(destination + '/'));
    })) throw new Error('La ruta coincide con un archivo o carpeta existente. Elige otro destino.');
    return { filename: path.split('/').at(-1), path: full };
  }

  function registerCatalog(catalog) {
    const location = localizationPath(catalog.path);
    const lang = LocalizationCatalog.read(catalog).language;
    if (!location || !lang) return languageManifests;
    const { base, relative } = location;
    const english = lang === 'English';
    if (!english && !relative.includes('/')) throw new Error('Indica una subcarpeta de idioma, como ModuleData/Languages/SP/mi_catalogo.xml.');
    const manifestPath = `${base}/language_data.xml`;
    const registrations = [[manifestPath, 'English', english ? relative : '']];
    if (!english) registrations.push([`${base}/${relative.split('/')[0]}/language_data.xml`, lang, relative]);
    const manifests = [...languageManifests];
    for (const [path, id, xmlPath] of registrations) {
      let index = manifests.findIndex(file => file.path?.toLowerCase() === path.toLowerCase());
      if (index < 0 && modFolder && [...modFolder.entries.keys()].some(file => file.toLowerCase() === path.toLowerCase())) {
        throw new Error('No se puede actualizar el registro de idioma en «' + path + '». Revisa ese XML.');
      }
      if (index < 0 && !modFolder) {
        const loose = manifests.filter(file => !file.path && LocalizationCatalog.readManifest(file).language === id);
        if (loose.length === 1) index = manifests.indexOf(loose[0]);
      }
      const previous = manifests[index];
      const result = LocalizationCatalog.manifest(previous?.path ?? path, id, xmlPath, previous);
      if (index < 0) manifests.push(result);
      else manifests[index] = result;
    }
    return manifests;
  }

  function bindLocalization(target, restore) {
    if (!target) return;
    const choose = element('select');
    const key = element('input', 'mono');
    const dictionary = element('datalist');
    const input = element('textarea');
    const settings = element('div', 'localization-settings');
    const lang = element('input');
    const path = element('input', 'mono');
    const upload = element('input');
    upload.type = 'file';
    upload.accept = '.xml,application/xml,text/xml';
    const uploadField = field('Archivo del catálogo', upload);
    const error = element('p', 'binding-error');
    error.setAttribute('role', 'alert');
    const cancel = restore ?? (() => modal.close());
    const available = catalog => catalogEntries(catalog).some(entry => entry.id === target.id);
    const preferred = catalogs.find(catalog => LocalizationCatalog.read(catalog).language === language && available(catalog))
      ?? catalogs.find(catalog => LocalizationCatalog.read(catalog).language === language && LocalizationCatalog.read(catalog).container)
      ?? catalogs.find(available) ?? catalogs.find(catalog => LocalizationCatalog.read(catalog).container);
    for (const [index, catalog] of catalogs.entries()) {
      const label = [catalog.path ?? catalog.filename, LocalizationCatalog.read(catalog).language].filter(Boolean).join(' · ');
      const option = element('option', '', label);
      option.value = String(index);
      choose.append(option);
    }
    const option = element('option', '', 'Crear catálogo XML…');
    option.value = 'new';
    choose.append(option);
    const importOption = element('option', '', 'Cargar catálogo XML…');
    importOption.value = 'import';
    choose.append(importOption);
    choose.value = preferred ? String(catalogs.indexOf(preferred)) : 'new';
    dictionary.id = 'localization-keys';
    key.setAttribute('list', dictionary.id);
    key.maxLength = 180;
    key.spellcheck = false;
    key.readOnly = !target.setKey;
    key.value = suggestedKey(target);
    input.value = target.text;
    lang.value = language || 'English';
    lang.maxLength = 100;
    path.maxLength = 500;
    path.spellcheck = false;
    let newLanguage = lang.value;
    let incoming;
    let automaticPath = defaultCatalogPath(lang.value);
    path.value = automaticPath;
    settings.append(uploadField, field('Idioma de Bannerlord', lang), field('Ruta relativa al mod', path));
    const details = element('p', 'hint');
    const createText = field('Texto de la entrada', input);
    const actions = element('div', 'modal-actions');
    const apply = button('Vincular entrada', save, 'primary');
    let existing;
    const chosenCatalog = () => choose.value === 'import' ? incoming : catalogs[choose.value];
    function refresh() {
      const catalog = chosenCatalog();
      const importingCatalog = choose.value === 'import';
      existing = catalog && catalogEntries(catalog).find(entry => entry.id === key.value.trim());
      settings.hidden = choose.value !== 'new' && !importingCatalog;
      uploadField.hidden = !importingCatalog;
      lang.readOnly = importingCatalog;
      createText.hidden = Boolean(existing);
      apply.disabled = importingCatalog && !incoming;
      details.textContent = existing ? existing.text : (apply.disabled ? 'Selecciona el catálogo que quieres incorporar.' : 'Se añadirá una entrada con esta clave.');
      apply.textContent = existing ? 'Vincular entrada' : 'Crear y vincular entrada';
      error.hidden = true;
    }
    function rebuildKeys() {
      const catalog = chosenCatalog();
      const choices = document.createDocumentFragment();
      for (const entry of catalog ? catalogEntries(catalog) : []) {
        const option = element('option');
        option.value = entry.id;
        option.label = entry.text.split('\n')[0].slice(0, 90);
        choices.append(option);
      }
      dictionary.replaceChildren(choices);
      refresh();
    }
    function resetPath() {
      lang.value = choose.value === 'import' ? (incoming ? LocalizationCatalog.read(incoming).language : '') : newLanguage;
      const suggested = defaultCatalogPath(lang.value || newLanguage);
      automaticPath = choose.value === 'import' && incoming ? suggested.replace(/[^/]+$/, () => incoming.filename) : suggested;
      path.value = automaticPath;
      rebuildKeys();
    }
    function save() {
      const id = key.value.trim();
      try {
        if ((!existing || (target.setKey && id !== target.id)) && !LocalizationCatalog.keyPattern.test(id)) {
          throw new Error('Introduce una clave válida con letras, números, puntos, guiones o guiones bajos.');
        }
        const isNew = choose.value === 'new' || choose.value === 'import';
        const location = isNew && newCatalogLocation(path.value);
        const catalog = choose.value === 'new' ? LocalizationCatalog.create(location.filename, location.path, lang.value.trim())
          : (choose.value === 'import' ? { ...incoming, ...location } : chosenCatalog());
        if (xmlDrafts.has(catalog)) throw new Error('Aplica o descarta el borrador de XML completo de este catálogo.');
        const languageId = LocalizationCatalog.read(catalog).language;
        const matches = (translations.get(id) ?? []).filter(entry => entry.language === languageId && entry !== existing);
        if (!existing && matches.length) {
          throw new Error('Esa clave ya existe en otro catálogo del mismo idioma. Elige ese catálogo para vincularla.');
        }
        if (existing && matches.some(entry => entry.text !== existing.text)) throw new Error('La clave tiene textos distintos en catálogos del mismo idioma. Usa una clave única para este texto.');
        const manifests = registerCatalog(catalog);
        if (!existing) LocalizationCatalog.addEntry(catalog, id, input.value);
        target.setKey?.(id);
        if (isNew || !existing || manifests.some((file, index) => file !== languageManifests[index])) dirtyCatalogs.add(catalog);
        languageManifests = manifests;
        setCatalogs(isNew ? [...catalogs, catalog] : catalogs, languageId || language);
        metadata();
        renderGraph();
        renderInspector();
        cancel();
        notice(`Clave «${id}» vinculada.`);
      } catch (failure) {
        error.textContent = failure.message;
        error.hidden = false;
      }
    }
    choose.addEventListener('change', resetPath);
    key.addEventListener('input', refresh);
    lang.addEventListener('change', () => {
      newLanguage = lang.value.trim();
      const next = defaultCatalogPath(lang.value.trim());
      if (!path.value || path.value === automaticPath) path.value = next;
      automaticPath = next;
    });
    upload.addEventListener('change', async () => {
      const file = upload.files[0];
      incoming = undefined;
      resetPath();
      if (!file) return;
      try {
        if (file.size > 3_000_000) throw new Error('El catálogo XML supera el tamaño admitido.');
        const source = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(await file.arrayBuffer());
        if (upload.files[0] !== file) return;
        const candidate = { filename: file.name, source };
        if (!LocalizationCatalog.read(candidate).language) throw new Error('El catálogo debe declarar su idioma en la etiqueta tag.');
        incoming = candidate;
        if (choose.value === 'import') resetPath();
      } catch (failure) {
        if (choose.value !== 'import' || upload.files[0] !== file) return;
        error.textContent = failure.message;
        error.hidden = false;
      }
    });
    actions.append(button('Volver', cancel), apply);
    rebuildKeys();
    openModal('Vincular localización', field('Catálogo XML', choose), settings, field('Clave de localización', key), dictionary,
      createText, details, error, actions);
  }

  function fileName(name = project.name) {
    return name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'dialogo';
  }

  function exportCode() {
    if (DialogueProject.validate(project).errors.length) { showValidation(); return; }
    let code;
    try {
      code = project.csharp ? generateSource(project.csharp, false) : DialogueProject.generate(project);
    } catch (error) {
      openModal('No se pudo exportar C#', element('p', '', error.message));
      return;
    }
    const filename = project.csharp ? project.csharp.filename.replace(/\.cs$/i, '.editado.cs') : `${fileName()}.cs`;
    const pre = element('pre', '', code);
    pre.tabIndex = 0;
    const actions = element('div', 'modal-actions');
    actions.append(button('Copiar código', async () => {
      try {
        await navigator.clipboard.writeText(code);
        notice('Código copiado.');
      } catch {
        const selection = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(pre);
        selection.removeAllRanges();
        selection.addRange(range);
        if (document.execCommand('copy')) notice('Código copiado.');
        else notice('El código está seleccionado. Pulsa Ctrl+C para copiarlo.');
      }
    }), button('Descargar .cs', () => download(code, 'text/plain;charset=utf-8', filename), 'primary'));
    const hint = project.csharp
      ? `Se descargará una copia completa del archivo activo como ${filename}. Guardar JSON incluye las fuentes abiertas.`
      : 'Pega este método en la clase que registra la conversación. Si la clase ya tiene un método AddDialogs, integra o sustituye sus líneas.';
    openModal('Exportar C#', element('p', 'hint', hint), pre, actions);
  }

  const storySections = { popups: 'Ventanas', quests: 'Misiones', persuasion: 'Persuasión' };

  const storyVariants = field => resolveVariants(field.reference, field.file, field.owner);

  function storyText(field, resolved = selectedVariant(storyVariants(field))) {
    const reference = resolved && StoryContent.currentText(resolved.file, resolved.reference);
    const fallback = reference?.fallback;
    const entries = reference?.id ? translations.get(reference.id) ?? [] : [];
    const localized = displayEntry(entries, { fallback });
    const raw = localized?.text ?? fallback ?? field.expression ?? '';
    return { resolved, reference, fallback, entries, raw, shown: BannerlordText.render(raw, textConditions) };
  }

  function storyConditions(fields) {
    const names = new Set();
    for (const field of fields) variantConditions(storyVariants(field), item => storyText(field, item).raw, names);
    return names;
  }

  function storyItemLabel(kind, item) {
    if (item.topic) return [item.owner, item.file.filename, item.topic].join(' · ');
    const field = item.fields.find(field => field.label === (kind === 'persuasion' ? 'Pregunta' : 'Título'))
      ?? (kind === 'popups' ? item.fields.find(field => field.label === 'Texto de la ventana') : undefined);
    const description = field && storyText(field).shown;
    const title = description ? description.split('\n')[0].slice(0, 100) : item.name;
    const extra = kind === 'quests' ? item.name : 'línea ' + item.line;
    return `${title} · ${extra}`;
  }

  function sourceLocation(file, line) {
    return [file.path ?? file.filename, line && 'línea ' + line].filter(Boolean).join(' · ');
  }

  function storyField(item, updateView, restore) {
    const { resolved, reference, fallback, entries, shown } = storyText(item);
    const properties = element('div', 'story-field');
    const file = resolved?.file ?? item.file;
    const position = reference?.textRange?.start;
    const line = position === undefined ? item.line : file.source.slice(0, position).split(/\r\n|\r|\n/).length;
    properties.append(element('p', 'muted mono', sourceLocation(file, line)));
    if (reference?.id) properties.append(element('p', 'muted mono', reference.id));
    const primary = entries.find(entry => entry.language === language) ?? entries.find(entry => !entry.language);
    if (primary) properties.append(catalogField(primary, true, updateView));
    const input = element('textarea');
    input.value = position === undefined ? (fallback || item.expression || shown) : fallback;
    input.maxLength = 10000;
    input.readOnly = position === undefined;
    properties.append(field(input.readOnly ? 'Referencia C#' : 'Texto C#', input));
    if (!primary) properties.append(conditionalPreview(() => storyText(item).raw).preview);
    if (!input.readOnly) {
      input.addEventListener('input', () => {
        StoryContent.updateText(file, resolved.reference, input.value);
        dirtyStoryFiles.add(file);
        metadata();
        refreshTextViews();
        updateView();
      });
      properties.append(button('Descargar C# de este texto', () => {
        try {
          download(generateSource(file), 'text/plain;charset=utf-8', file.filename.replace(/\.cs$/i, '.editado.cs'));
          notice('Copia C# descargada.');
        } catch (error) { notice(error.message); }
      }));
    }
    const target = () => referenceTarget(resolved, item.label, item.wrapForLocalization);
    if (target()) properties.append(button('Vincular localización', () => bindLocalization(target(), restore)));
    const other = entries.filter(entry => entry !== primary);
    if (other.length) {
      const details = element('details', 'text-catalog');
      details.append(element('summary', '', 'Otras traducciones'), ...other.map(entry => catalogField(entry, false, updateView)));
      properties.append(details);
    }
    return properties;
  }

  function showStory(kind, selected, selectedField = '0') {
    const sections = Object.keys(storySections).filter(key => content[key].length);
    if (!sections.length) return;
    if (!sections.includes(kind)) kind = sections[0];
    const items = content[kind];
    const tabs = element('div', 'story-tabs');
    for (const key of sections) {
      const tab = button(storySections[key], () => showStory(key), key === kind ? 'primary' : '');
      tab.setAttribute('aria-pressed', String(key === kind));
      tabs.append(tab);
    }
    const chooseItem = element('select');
    for (const [index, item] of items.entries()) {
      const option = element('option', '', storyItemLabel(kind, item));
      option.value = String(index);
      chooseItem.append(option);
    }
    chooseItem.value = String(Math.max(0, items.indexOf(selected)));
    const panel = element('div', 'story-panel');
    function renderItem(activeField = '0') {
      const item = items[Number(chooseItem.value)];
      const location = element('p', 'muted mono', sourceLocation(item.file, item.line));
      const card = element('div');
      panel.replaceChildren(location);
      const updateView = () => {
        chooseItem.selectedOptions[0].textContent = storyItemLabel(kind, item);
      };
      if (kind === 'quests') {
        const dialogue = opened.find(project => project.csharp === item.file);
        if (dialogue) panel.append(button('Ver diálogos del archivo', () => { modal.close(); load(dialogue); }));
      }
      if (kind === 'persuasion') {
        const difficulty = item.settings.difficulty.split('.').at(-1) || 'Medium';
        panel.append(element('p', 'hint', `Dificultad ${difficulty} · Meta ${item.settings.goalValue}`));
        if (item.tasks.some(task => task.options.length)) panel.append(button('Probar persuasión', () => previewPersuasion(item, () => showStory(kind, item))));
      }
      if (kind === 'popups') {
        panel.append(button('Previsualizar ventana', () => {
          const body = element('div', 'story-popup');
          const actions = element('div', 'modal-actions');
          const back = () => showStory(kind, item);
          function draw() {
            const text = [];
            const choices = [];
            for (const field of item.fields) {
              const rendered = storyText(field).shown;
              if (field.label.startsWith('Botón')) choices.push(button(rendered, back));
              else text.push(element(field.label === 'Título' ? 'h3' : 'p', '', rendered));
            }
            body.replaceChildren(...text);
            actions.replaceChildren(...(choices.length ? choices : [button('Volver', back)]));
          }
          const conditions = textConditionControls(storyConditions(item.fields), draw);
          draw();
          const identity = item.topic ? [element('p', 'muted mono', storyItemLabel(kind, item))] : [];
          openModal('Vista previa de ventana', ...identity, ...(conditions ? [conditions] : []), body, actions);
        }));
      }
      if (!item.fields.length) return;
      const chooseField = element('select');
      for (const [index, field] of item.fields.entries()) {
        const detail = storyText(field).reference?.id || field.reference?.member;
        const option = element('option', '', [field.label, detail].filter(Boolean).join(' · '));
        option.value = String(index);
        chooseField.append(option);
      }
      const renderField = () => {
        const field = item.fields[Number(chooseField.value)];
        const inputs = element('div');
        const label = chooseField.selectedOptions[0];
        function drawField() {
          const detail = storyText(field).reference?.id || field.reference?.member;
          label.textContent = [field.label, detail].filter(Boolean).join(' · ');
          inputs.replaceChildren(storyField(field, updateView, () => showStory(kind, item, chooseField.value)));
          if (field.skill) inputs.prepend(element('p', 'hint', [field.skill, field.trait, field.strength].filter(Boolean).map(value => value.split('.').at(-1)).join(' · ')));
        }
        const conditions = textConditionControls(variantConditions(storyVariants(field)), () => { drawField(); updateView(); });
        card.replaceChildren(...(conditions ? [conditions] : []), inputs);
        drawField();
      };
      chooseField.value = activeField;
      chooseField.addEventListener('change', renderField);
      panel.append(field('Texto', chooseField), card);
      renderField();
    }
    chooseItem.addEventListener('change', () => renderItem());
    renderItem(selectedField);
    openModal('Contenido del mod', tabs, field({ popups: 'Ventana', quests: 'Misión', persuasion: 'Secuencia' }[kind], chooseItem), panel);
  }

  function persuasionForLine(line, source = project) {
    const method = /^(?:this\.)?([A-Za-z_]\w*)$/.exec(line.consequence.trim())?.[1];
    const matches = content.persuasion.filter(item => item.name === method);
    return matches.find(item => item.file === source.csharp) ?? (matches.length === 1 ? matches[0] : null);
  }

  function previewPersuasion(item, onBack) {
    const panel = element('div', 'story-panel');
    const number = value => value && /^[+-]?\d+(?:\.\d*)?[fF]?$/.test(value) ? Number(value.replace(/[fF]$/, '')) : undefined;
    const settings = item.settings;
    const goal = number(settings.goalValue);
    const initial = number(settings.initialProgress);
    const outcomes = [['Éxito', number(settings.successValue)], ['Éxito crítico', number(settings.criticalSuccessValue)],
      ['Fallo', 0], ['Fallo crítico', -number(settings.criticalFailValue)]];
    if (!Number.isFinite(goal) || goal <= 0 || !Number.isFinite(initial) || initial < 0 || outcomes.some(([, delta]) => !Number.isFinite(delta))) {
      openModal('Probar persuasión', element('p', 'hint', 'La meta o la puntuación inicial depende de la partida.'), button('Volver', onBack));
      return;
    }
    let taskIndex = 0;
    let score = Math.min(initial, goal);
    let used = new Set();
    const outcome = element('select');
    for (const [index, [label]] of outcomes.entries()) {
      const option = element('option', '', label);
      option.value = String(index);
      outcome.append(option);
    }
    const outcomeField = field('Resultado del intento', outcome);
    function draw() {
      const task = item.tasks[taskIndex];
      const choices = task?.options.filter(option => !option.blocked && !used.has(option)) ?? [];
      panel.replaceChildren(element('p', 'hint', `Progreso ${score} / ${goal}`));
      const question = task?.fields.find(field => field.label === 'Pregunta');
      if (question) panel.append(element('p', 'preview-line', storyText(question).shown));
      if (score >= goal || !choices.length) {
        const success = score >= goal;
        panel.append(element('p', 'inspector-caption', success ? 'Persuasión lograda' : 'Persuasión fallida'));
        const response = task?.fields.find(field => field.label === 'Fallo final');
        if (!success && response) panel.append(element('p', 'preview-line', storyText(response).shown));
        panel.append(button('Reiniciar persuasión', () => { score = Math.min(initial, goal); taskIndex = 0; used = new Set(); draw(); }));
        return;
      }
      const options = element('div', 'preview-options');
      for (const option of choices) options.append(button(storyText(option).shown, () => {
        const [, delta] = outcomes[Number(outcome.value)];
        score = Math.min(goal, Math.max(0, score + delta));
        used.add(option);
        if (taskIndex + 1 < item.tasks.length && task.options.every(option => option.blocked || used.has(option))) taskIndex++;
        draw();
      }));
      panel.append(outcomeField, options);
    }
    const conditions = textConditionControls(storyConditions(item.fields), draw, false);
    openModal('Probar persuasión', element('p', 'hint', 'Elige el resultado de cada intento para simular el progreso.'),
      ...(conditions ? [conditions] : []), panel, button('Volver', onBack));
    draw();
  }

  function play() {
    if (DialogueProject.validate(project).errors.length) { showValidation(); return; }
    const previewStart = { source: project, state: findState(selectedState) ?? findState(project.entry) };
    let current = previewStart;
    const history = [];
    const sharedMenus = new Set();
    for (const source of opened) {
      if (!source.csharp) continue;
      const slots = CSharpDialogue.registrations(source.csharp).slots;
      for (const slot of slots) if (slot.sharedMenu) sharedMenus.add(slot.lines[0].from);
    }
    const menuLinks = (state, source) => sharedMenus.has(state.token) ? linkedSources(state, source) : [];
    const sources = new Set([project]);
    for (const source of sources) {
      for (const state of source.states) {
        const links = state.external ? linkedSources(state, source) : menuLinks(state, source);
        for (const { candidate } of links) sources.add(candidate);
      }
    }
    const active = new Set();
    const conditions = element('details', 'preview-conditions');
    const list = element('div', 'condition-list');
    const preview = element('div', 'preview-stage');
    const textNames = new Set();
    for (const source of sources) {
      for (const line of source.lines) {
        if (line.condition) active.add(line.condition);
        if (line.clickable) active.add(line.clickable);
        variantConditions(lineVariants(line, source), variant => rawLineText(line, variant ?? null), textNames);
      }
    }
    const textRules = textConditionControls(textNames, () => drawPreview(), false);
    for (const name of active) {
      const label = element('label', 'mono');
      const toggle = element('input');
      toggle.type = 'checkbox';
      toggle.checked = true;
      toggle.addEventListener('change', () => { if (toggle.checked) active.add(name); else active.delete(name); drawPreview(); });
      label.append(toggle, document.createTextNode(` ${name}`));
      list.append(label);
    }
    conditions.append(element('summary', '', 'Simular condiciones C#'), element('p', 'hint', 'Marca las condiciones que se tomarán como verdaderas en la simulación.'), list);

    function paragraphFor(line, source) {
      const row = element('div', `preview-line ${line.speaker}`);
      const text = displayText(line, source);
      row.append(element('span', `line-type ${line.speaker}`, speakerOf(line)), element('span', '', text));
      if (line.consequence) row.append(element('span', 'hint mono', `Acción asociada · ${line.consequence}`));
      return row;
    }

    function drawPreview(focusNext = false) {
      let { state, source } = current;
      const links = state.external ? linkedSources(state, source) : [];
      if (links.length === 1) {
        const [{ candidate, target }] = links;
        current = { source: candidate, state: target };
        ({ state, source } = current);
      }
      const cards = history.slice(-3).map(({ line, source }) => paragraphFor(line, source));
      preview.replaceChildren(element('p', 'inspector-caption', titleOf(state)), ...cards);
      const options = element('div', 'preview-options');
      if (state.external) {
        if (links.length) {
          for (const { candidate, target } of links) options.append(button(candidate.name, () => {
            current = { source: candidate, state: target };
            drawPreview(true);
          }));
          preview.append(options);
          if (focusNext) options.firstElementChild.focus();
        } else {
          const message = state.token === 'close_window' ? 'Fin de la conversación.' : `Continúa en el juego con «${state.token}».`;
          preview.append(element('p', 'hint', message));
        }
        return;
      }
      const branches = [{ candidate: source, target: state }, ...menuLinks(state, source)];
      const available = branches.flatMap(({ candidate, target }) => candidate.lines
        .filter(line => line.source === target.id && (!line.condition || active.has(line.condition)))
        .map(line => ({ line, source: candidate })));
      available.sort((a, b) => Number(b.line.priority) - Number(a.line.priority));
      if (!available.length) {
        preview.append(element('p', 'hint', 'Ninguna línea está disponible con estas condiciones.'));
        return;
      }
      const npc = available.find(({ line }) => line.speaker === 'npc');
      const follow = ({ line, source }) => {
        const destination = source.states.find(state => state.id === line.destination);
        if (!destination) {
          preview.append(element('p', 'hint', 'La línea necesita un destino.'));
          return;
        }
        history.push({ line, source });
        current = { source, state: destination };
        const persuasion = persuasionForLine(line, source);
        if (persuasion?.tasks.some(task => task.options.length)) {
          previewPersuasion(persuasion, () => {
            openModal('Probar diálogo', ...previewContents);
            drawPreview(true);
          });
          return;
        }
        drawPreview(true);
      };
      if (npc) {
        preview.append(paragraphFor(npc.line, npc.source));
        options.append(button('Continuar', () => follow(npc), 'primary'));
      } else {
        options.append(...available.map(option => {
          const { line, source } = option;
          const text = displayText(line, source);
          const choice = button(line.repeat ? `Lista dinámica · ${text}` : text, () => follow(option));
          choice.disabled = Boolean(line.clickable && !active.has(line.clickable));
          return choice;
        }));
      }
      preview.append(options);
      if (focusNext) options.firstElementChild.focus();
    }

    const actions = element('div', 'modal-actions');
    actions.append(button('Reiniciar', () => { current = previewStart; history.length = 0; drawPreview(true); }));
    const previewContents = [...(active.size ? [conditions] : []), ...(textRules ? [textRules] : []), preview, actions];
    openModal('Probar diálogo', ...previewContents);
    drawPreview();
  }

  function load(data, selected) {
    project = data;
    lastSlot = 0;
    $('project-name').value = project.name;
    const state = selected ?? findState(project.entry)?.id ?? project.states[0]?.id;
    select(state, linesFor(state)[0]?.id);
    renderSources();
    metadata();
    fit();
    if (window.matchMedia('(max-width: 700px)').matches || (project.csharp && camera.scale < .45)) focusOnSelection();
  }

  function renderSources() {
    const picker = $('source-picker');
    picker.hidden = opened.length < 2 && !project.csharp?.path;
    picker.replaceChildren(...opened.map((item, index) => {
      const option = element('option', '', item.csharp?.path ?? item.csharp?.filename ?? item.name);
      option.value = String(index);
      return option;
    }));
    picker.value = String(opened.indexOf(project));
  }

  function catalogEntries(catalog) {
    return LocalizationCatalog.read(catalog).entries;
  }

  function catalogKey(catalog) {
    return (catalog.path ?? catalog.filename) + '\0' + LocalizationCatalog.read(catalog).language;
  }

  function setCatalogs(files, preferred = language) {
    const index = new Map();
    const variants = new Map();
    const languages = new Set();
    for (const catalog of files) {
      for (const entry of catalogEntries(catalog)) {
        if (entry.language) languages.add(entry.language);
        if (!index.has(entry.id)) index.set(entry.id, []);
        index.get(entry.id).push(entry);
        const base = entry.id.match(/^(.*)_\d+(?:_[ab])?$/)?.[1];
        if (base) {
          if (!variants.has(base)) variants.set(base, []);
          variants.get(base).push(entry);
        }
      }
    }
    catalogs = files;
    for (const catalog of dirtyCatalogs) {
      if (!files.includes(catalog)) dirtyCatalogs.delete(catalog);
    }
    for (const catalog of xmlDrafts.keys()) {
      if (!files.includes(catalog)) xmlDrafts.delete(catalog);
    }
    $('export-xml').hidden = !catalogs.length && !languageManifests.length;
    $('edit-catalogs').hidden = !catalogs.length;
    translations = index;
    xmlVariants = variants;
    const options = [...languages];
    language = languages.has(preferred) ? preferred
      : options.find(value => /^(español|spanish)/i.test(value)) ?? options[0] ?? '';
    const picker = $('language-picker');
    picker.hidden = !options.length;
    picker.replaceChildren(...options.map(value => {
      const option = element('option', '', value);
      option.value = value;
      return option;
    }));
    picker.value = language;
  }

  function sourceEntries(file) {
    if (!file || typeof file.filename !== 'string' || typeof file.source !== 'string' || file.source.length > 2_000_000) {
      throw new Error('La fuente de texto C# no es válida.');
    }
    if (!indexedSources.has(file)) indexedSources.set(file, CSharpDialogue.localizationIndex(file.source));
    return indexedSources.get(file);
  }

  function setTextSources(helpers) {
    const index = new Map();
    const files = [...opened.map(item => item.csharp).filter(Boolean), ...helpers];
    for (const file of files) {
      for (const member of sourceEntries(file)) {
        const entry = { ...member, file };
        const key = entry.name + ':' + (entry.arity ?? 'field');
        for (const name of [entry.owner + '.' + key, key]) {
          if (!index.has(name)) index.set(name, []);
          index.get(name).push(entry);
        }
      }
    }
    textSources = helpers;
    textMembers = index;
    content = StoryContent.collect(files, sourceEntries);
    $('story-content').hidden = !Object.values(content).some(items => items.length);
    for (const file of dirtyStoryFiles) if (!files.includes(file)) dirtyStoryFiles.delete(file);
  }

  function hasUnsavedChanges() {
    return Boolean(dirtyProjects.size || dirtyCatalogs.size || dirtyStoryFiles.size || xmlDrafts.size);
  }

  function snapshotWorkspace(active, saved = false) {
    return {
      ...structuredClone({ projects: opened, helpers: textSources, manifests: languageManifests, registrationHelpers: dialogueHelpers }),
      // Keep the imported XML alongside its saved edits so ZIP export can still compare against the original file.
      xml: catalogs.map(catalog => ({ ...catalog, editedSource: LocalizationCatalog.generate(catalog) })),
      preferred: language, active, saved,
    };
  }

  function openDocuments({ projects, xml = [], active = 0, helpers = [], preferred = '', folder = null, manifests = [],
    registrationHelpers = helpers, saved = false }, checkpoint) {
    opened = projects;
    modFolder = folder;
    languageManifests = manifests;
    dialogueHelpers = registrationHelpers;
    textConditions.clear();
    dirtyProjects.clear();
    dirtyCatalogs.clear();
    dirtyStoryFiles.clear();
    xmlDrafts.clear();
    $('export-folder').hidden = !folder;
    $('export-code').classList.toggle('primary', !folder);
    setCatalogs(xml, preferred);
    setTextSources(helpers);
    savedWorkspace = checkpoint ?? snapshotWorkspace(active, saved);
    load(projects[active] ?? projects[0]);
  }

  function replaceProject(action) {
    if (hasUnsavedChanges()) confirmAction('Cambiar de proyecto', 'Se perderán los cambios sin guardar del proyecto actual.', action);
    else action();
  }

  function undoWorkspace() {
    const version = savedWorkspace.saved ? 'última versión guardada' : 'versión inicial del proyecto';
    confirmAction('Deshacer cambios', `Se descartarán todos los cambios sin guardar. Volverás a la ${version}.`, () => {
      try {
        const restored = structuredClone(savedWorkspace);
        restored.xml = restored.xml.map(({ editedSource, ...catalog }) => {
          LocalizationCatalog.read(catalog, true);
          if (editedSource !== catalog.source) LocalizationCatalog.replaceSource(catalog, editedSource);
          return catalog;
        });
        const documents = restored.projects.map(item => item.csharp).filter(Boolean);
        const workspace = CSharpDialogue.partialWorkspace([...documents, ...restored.registrationHelpers]);
        for (const document of documents) CSharpDialogue.registrations(document, workspace);
        openDocuments({ ...restored, folder: modFolder }, savedWorkspace);
        notice(`Se restauró la ${version}.`);
      } catch (error) {
        openModal('No se pudieron deshacer los cambios', element('p', '', error.message));
      }
    });
  }

  async function readSources(files, folder) {
    const projects = [];
    const sources = [];
    const xml = [];
    const manifests = [];
    const helpers = [];
    const warnings = [];
    const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
    for (const file of files) {
      const path = folder ? file.webkitRelativePath : undefined;
      const label = path ?? file.name;
      try {
        const isXml = /\.xml$/i.test(file.name);
        if (!isXml && !/\.cs$/i.test(file.name)) throw new Error('Formato compatible: .cs, .json o .xml.');
        if (file.size > (isXml ? 3_000_000 : 2_000_000)) {
          throw new Error(isXml ? 'El catálogo XML supera el tamaño admitido.' : 'El archivo C# supera el tamaño admitido.');
        }
        const source = decoder.decode(await file.arrayBuffer());
        const fileSource = { filename: file.name, source };
        if (path) fileSource.path = path;
        if (isXml) {
          if (/^language_data\.xml$/i.test(file.name)
            && new DOMParser().parseFromString(source, 'application/xml').documentElement.localName === 'LanguageData') {
            LocalizationCatalog.readManifest(fileSource);
            manifests.push(fileSource);
            continue;
          }
          try { catalogEntries(fileSource); } catch (error) {
            if (folder && /no contiene entradas de texto reconocibles/.test(error.message)) continue;
            throw error;
          }
          xml.push(fileSource);
          continue;
        }
        sources.push(fileSource);
      } catch (error) {
        warnings.push(label + ' · ' + error.message);
      }
    }
    if (folder) sources.sort((first, second) => first.path.localeCompare(second.path));
    const workspace = CSharpDialogue.partialWorkspace(sources);
    for (const file of sources) {
      const { source, filename, path } = file;
      const label = path ?? filename;
      try {
        const data = CSharpDialogue.importFile(source, filename, workspace);
        if (path) data.csharp.path = path;
        projects.push(data);
        for (const message of CSharpDialogue.registrations(data.csharp).warnings) warnings.push(label + ' · ' + message);
      } catch (error) {
        try {
          const members = sourceEntries(file);
          const auxiliary = workspace.sources.has(source)
            || members.some(entry => entry.reference.id || entry.reference.fallback || entry.reference.condition) || StoryContent.isRelevant(file, members);
          if (auxiliary) helpers.push(file);
          if (!/No se encontraron registros/.test(error.message) || (!auxiliary && !folder && files.length === 1)) warnings.push(label + ' · ' + error.message);
        } catch (failure) {
          warnings.push(label + ' · ' + failure.message);
        }
      }
    }
    return { projects, xml, manifests, helpers, warnings };
  }

  function reportImport({ projects, xml, manifests, helpers, warnings }, folder) {
    const loaded = [];
    if (folder) loaded.push(folder.name);
    if (projects.length) loaded.push(projects.length === 1 ? '1 archivo C#' : projects.length + ' archivos C#');
    if (xml.length) loaded.push(xml.length === 1 ? '1 catálogo XML' : xml.length + ' catálogos XML');
    if (manifests.length && !xml.length) loaded.push(manifests.length === 1 ? '1 registro de idioma' : manifests.length + ' registros de idioma');
    if (helpers.length) loaded.push(helpers.length === 1 ? '1 fuente de texto C#' : helpers.length + ' fuentes de texto C#');
    const summary = loaded.join(' · ');
    if (!warnings.length && (!folder || projects.length)) { notice(summary); return; }
    const list = element('ul', 'error-list');
    for (const message of warnings) list.append(element('li', '', message));
    const hint = folder && !projects.length
      ? element('p', '', 'Puedes consultar los textos detectados en Contenido del mod o Catálogos XML.') : null;
    openModal(warnings.length ? 'Importación parcial' : 'Carpeta abierta', element('p', '', summary), ...[hint, warnings.length ? list : null].filter(Boolean));
  }

  board.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    suppressClick = false;
    const head = event.target.closest('.node-head');
    if (head && connecting) return;
    if (!head && event.target !== board) return;
    const card = head?.closest('.node');
    const state = card ? findState(card.dataset.state) : null;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, cameraX: camera.x, cameraY: camera.y,
      state, card, startX: state?.x, startY: state?.y, moved: false };
  });

  board.addEventListener('pointermove', event => {
    if (connecting) {
      const rect = board.getBoundingClientRect();
      pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      draw();
    }
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    if (!drag.moved) {
      board.setPointerCapture(event.pointerId);
      board.classList.add('is-dragging');
      drag.moved = true;
    }
    if (drag.state) {
      drag.state.x = clamp(Math.round(drag.startX + dx / camera.scale), -999_000, 999_000);
      drag.state.y = clamp(Math.round(drag.startY + dy / camera.scale), -999_000, 999_000);
      drag.card.style.left = `${drag.state.x}px`;
      drag.card.style.top = `${drag.state.y}px`;
    } else {
      camera.x = drag.cameraX + dx;
      camera.y = drag.cameraY + dy;
      stage.style.transform = `translate(${camera.x}px, ${camera.y}px) scale(${camera.scale})`;
    }
    draw();
  });

  function finishDrag(event) {
    if (drag?.id !== event.pointerId) return;
    suppressClick = drag.moved;
    if (drag.moved && drag.state) { dirtyProjects.add(project); metadata(); }
    drag = null;
    board.classList.remove('is-dragging');
  }
  board.addEventListener('pointerup', finishDrag);
  board.addEventListener('pointercancel', finishDrag);
  board.addEventListener('pointerleave', () => { if (drag && !drag.moved) drag = null; });
  board.addEventListener('click', event => {
    if (!suppressClick || event.detail === 0) return;
    suppressClick = false;
    event.stopPropagation();
  }, true);
  board.addEventListener('wheel', event => {
    if (event.target.closest('button') && !event.ctrlKey) return;
    event.preventDefault();
    const rect = board.getBoundingClientRect();
    zoom(event.deltaY < 0 ? 1.12 : 1 / 1.12, event.clientX - rect.left, event.clientY - rect.top);
  }, { passive: false });

  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !connecting || modal.open) return;
    connecting = null;
    renderGraph();
  });
  window.addEventListener('beforeunload', event => {
    if (!hasUnsavedChanges()) return;
    event.preventDefault();
    event.returnValue = true;
  });
  $('project-name').addEventListener('input', event => { project.name = event.target.value; dirtyProjects.add(project); metadata(); });
  $('source-picker').addEventListener('change', event => load(opened[Number(event.target.value)]));
  $('language-picker').addEventListener('change', event => {
    language = event.target.value;
    renderGraph();
    renderInspector();
  });
  $('new-project').addEventListener('click', () => replaceProject(() => openDocuments({ projects: [DialogueProject.fresh()] })));
  $('load-demo').addEventListener('click', () => replaceProject(() => openDocuments({ projects: [DialogueProject.demo()] })));
  $('open-project').addEventListener('click', () => { if (!importing) $('project-file').click(); });
  $('open-folder').addEventListener('click', () => { if (!importing) $('mod-folder').click(); });
  $('open-folder').hidden = !('webkitdirectory' in $('mod-folder'));
  async function importSelection(event, asFolder = false) {
    const input = event.target;
    const files = [...input.files];
    input.value = '';
    if (!files.length || importing) return;
    importing = true;
    $('open-project').disabled = $('open-folder').disabled = true;
    try {
      if (asFolder) {
        const folder = ModFolder.read(files);
        const result = await readSources(folder.candidates, folder);
        const { projects, xml, helpers, manifests, warnings } = result;
        if (!projects.length && !xml.length && !Object.values(StoryContent.collect(helpers, sourceEntries)).some(items => items.length)) {
          throw new Error(warnings[0] || 'La carpeta no contiene diálogos, contenido narrativo ni catálogos XML reconocibles.');
        }
        replaceProject(() => {
          openDocuments({ projects: projects.length ? projects : [{ ...DialogueProject.fresh(), name: folder.name.slice(0, 100) }],
            xml, helpers, preferred: language, folder, manifests });
          reportImport(result, folder);
        });
        return;
      }
      if (files.length > 350 || files.reduce((size, file) => size + file.size, 0) > 90_000_000) throw new Error('La selección supera el tamaño admitido.');
      if (files.some(file => /\.json$/i.test(file.name))) {
        if (files.length !== 1) throw new Error('Abre el proyecto JSON de forma individual.');
        const source = await files[0].text();
        const data = JSON.parse(source);
        if (data?.workspace === 1) {
          const validSource = source => typeof source === 'string' && source.length <= 2_000_000;
          if (!Array.isArray(data.projects) || !data.projects.length || data.projects.length > 350 || !Array.isArray(data.catalogs)
            || !Number.isInteger(data.active) || (data.textSources !== undefined && !Array.isArray(data.textSources))
            || (data.dialogueSources !== undefined && (!Array.isArray(data.dialogueSources) || !data.dialogueSources.every(validSource)))
            || (data.languageManifests !== undefined && !Array.isArray(data.languageManifests))) {
            throw new Error('El espacio de trabajo JSON no es válido.');
          }
          const helpers = data.textSources ?? [];
          const manifests = data.languageManifests ?? [];
          data.catalogs.forEach(catalog => LocalizationCatalog.read(catalog, true));
          manifests.forEach(LocalizationCatalog.readManifest);
          for (const file of helpers) {
            sourceEntries(file);
            StoryContent.editsFor(file, DialogueProject.csharpString);
          }
          const projectSources = data.projects.map(item => item?.csharp).filter(file => validSource(file?.source));
          const registrationHelpers = data.dialogueSources?.map(source => ({ source })) ?? helpers;
          const workspace = CSharpDialogue.partialWorkspace([...projectSources, ...registrationHelpers]);
          const projects = data.projects.map(item => DialogueProject.importProject(JSON.stringify(item), workspace));
          replaceProject(() => {
            openDocuments({ projects, xml: data.catalogs, active: data.active, helpers, preferred: data.language,
              manifests, registrationHelpers, saved: true });
            notice('Proyecto abierto.');
          });
        } else {
          const data = DialogueProject.importProject(source);
          replaceProject(() => { openDocuments({ projects: [data], saved: true }); notice('Proyecto abierto.'); });
        }
        return;
      }
      const result = await readSources(files, null);
      const { projects, xml, manifests, helpers, warnings } = result;
      if (!projects.length && !xml.length && !manifests.length && !helpers.length) throw new Error(warnings[0] || 'No se encontraron registros de diálogo ni catálogos XML.');
      if (modFolder) {
        replaceProject(() => {
          openDocuments({ projects: projects.length ? projects : [DialogueProject.fresh()], xml, helpers, preferred: language, manifests });
          reportImport(result);
        });
        return;
      }
      const mergedHelpers = [...new Map([...textSources, ...helpers].map(file => [file.filename, file])).values()];
      if (projects.length) {
        replaceProject(() => {
          openDocuments({ projects, xml: xml.length ? xml : catalogs, helpers: mergedHelpers, preferred: language,
            manifests: xml.length || manifests.length ? manifests : languageManifests, registrationHelpers: helpers });
          reportImport(result);
        });
      } else {
        const filesByName = new Map([...catalogs, ...xml].map(catalog => [catalogKey(catalog), catalog]));
        const replacesEdits = [...dirtyCatalogs, ...xmlDrafts.keys()].some(catalog => filesByName.get(catalogKey(catalog)) !== catalog);
        const apply = () => {
          const manifestKey = file => file.path ?? LocalizationCatalog.readManifest(file).language;
          languageManifests = [...new Map([...languageManifests, ...manifests].map(file => [manifestKey(file), file])).values()];
          setCatalogs([...filesByName.values()]);
          setTextSources(mergedHelpers);
          dirtyProjects.add(project);
          metadata();
          renderGraph();
          renderInspector();
          reportImport(result);
        };
        if (replacesEdits) confirmAction('Reemplazar catálogo', 'Se perderán las traducciones sin guardar de los catálogos reemplazados.', apply);
        else apply();
      }
    } catch (error) {
      const detail = error instanceof SyntaxError ? 'El archivo no contiene JSON válido.' : error.message;
      openModal('No se pudo abrir el proyecto', element('p', '', detail));
    } finally {
      importing = false;
      $('open-project').disabled = $('open-folder').disabled = false;
    }
  }
  $('project-file').addEventListener('change', importSelection);
  $('mod-folder').addEventListener('change', event => importSelection(event, true));
  $('save-project').addEventListener('click', () => {
    if (showPendingXml()) return;
    try {
      const checkpoint = snapshotWorkspace(opened.indexOf(project), true);
      const { projects, helpers, manifests, registrationHelpers, xml, preferred, active } = checkpoint;
      const partialSources = files => files.map(file => file.source).filter(source => /\bpartial\b/.test(source));
      const originalSources = partialSources(registrationHelpers);
      const currentSources = partialSources(helpers);
      const separateSources = projects.some(item => item.csharp?.parser >= 4)
        && (originalSources.length !== currentSources.length || originalSources.some((source, index) => source !== currentSources[index]));
      const data = projects.length > 1 || xml.length || manifests.length || helpers.length || separateSources
        ? { workspace: 1, projects, catalogs: xml.map(({ filename, path, editedSource }) => ({ filename, path, source: editedSource })),
          languageManifests: manifests.map(({ filename, path, source }) => ({ filename, path, source })),
          ...(separateSources ? { dialogueSources: originalSources } : {}), textSources: helpers, language: preferred, active }
        : projects[active];
      download(`${JSON.stringify(data, null, 2)}\n`, 'application/json', `${fileName(modFolder?.name)}.json`);
      savedWorkspace = checkpoint;
      dirtyProjects.clear();
      dirtyCatalogs.clear();
      dirtyStoryFiles.clear();
      metadata();
      notice('Todos los cambios se guardaron en el proyecto JSON.');
    } catch (error) {
      openModal('No se pudieron guardar los cambios', element('p', '', error.message));
    }
  });
  $('undo-project').addEventListener('click', undoWorkspace);
  $('export-xml').addEventListener('click', exportXml);
  $('story-content').addEventListener('click', () => showStory());
  $('edit-catalogs').addEventListener('click', editCatalogs);
  $('export-folder').addEventListener('click', exportFolder);
  $('export-code').addEventListener('click', exportCode);
  $('play-dialogue').addEventListener('click', play);
  $('validation-button').addEventListener('click', showValidation);
  $('close-modal').addEventListener('click', () => modal.close());
  $('add-state').addEventListener('click', () => addState(false));
  $('add-exit').addEventListener('click', () => addState(true));
  $('zoom-out').addEventListener('click', () => zoom(1 / 1.2));
  $('zoom-in').addEventListener('click', () => zoom(1.2));
  $('fit').addEventListener('click', fit);
  new ResizeObserver(draw).observe(board);
  openDocuments({ projects: opened });
})();
