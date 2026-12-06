'use strict';

// Antes de que venga algún intelectual, *sí*, esto fue generado por IA. Creo que fue Opus 5.5. Ya ni me acuerdo.
// Osea, mira esta maraña, viejo. Ni aunque lo intente voy a entenderlo.

const CSharpDialogue = (() => {
  // The lexer keeps C# expressions opaque while locating calls and string literals.
  const tokenPattern = /\/\/[^\r\n]*|\/\*[\s\S]*?\*\/|\$*(?<raw>"{3,})[\s\S]*?\k<raw>|\$@"|@\$\x22|\$"|@"(?:[^"]|"")*"|"(?:[^"\\\r\n]|\\[^\r\n])*"|'(?:[^'\\\r\n]|\\[^\r\n])*'|@?[\p{L}_][\p{L}\p{N}_]*|[0-9][a-zA-Z0-9_]*|=>|\?\?|\s+|./syu;
  const openers = new Map([['(', ')'], ['[', ']'], ['{', '}']]);
  const closers = new Set(openers.values());
  const flowLines = new Map([
    ['NpcLine', ['npc', false, ['npcText', 'speakerDelegate', 'listenerDelegate', 'inputToken', 'outputToken']]],
    ['PlayerLine', ['player', false, ['playerText', 'listenerDelegate', 'inputToken', 'outputToken']]],
    ['NpcOption', ['npc', true, ['text', 'conditionDelegate', 'speakerDelegate', 'listenerDelegate', 'inputToken', 'outputToken']]],
    ['PlayerOption', ['player', true, ['text', 'listenerDelegate', 'inputToken', 'outputToken']]],
  ]);
  const flowCallbacks = new Map([['Condition', 'condition'], ['Consequence', 'consequence'], ['ClickableCondition', 'clickable']]);
  const flatParams = ['id', 'inputToken', 'outputToken', 'text', 'conditionDelegate', 'consequenceDelegate', 'priority', 'clickableConditionDelegate'];
  const topicOwner = 'CompanionStory.YsmayChapterOne';
  const topicParams = ['starter', 'topic', 'id', 'label', 'opening', 'choices', 'prompt', 'activity'];
  // These IssueBase properties supply the direct quest offer in IssuesCampaignBehavior.
  const issueOffer = new Map([
    ['IssueBriefByIssueGiver', ['npc', 'issue_offer', 'issue_explanation_player_response']],
    ['IssueAcceptByPlayer', ['player', 'issue_explanation_player_response', 'issue_quest_solution_brief']],
    ['IssueQuestSolutionExplanationByIssueGiver', ['npc', 'issue_quest_solution_brief', 'issue_offer_player_response']],
    ['IssueQuestSolutionAcceptByPlayer', ['player', 'issue_offer_player_response', 'issue_classic_quest_start']],
  ]);
  const analysis = new WeakMap();

  function tokenAt(source, start) {
    tokenPattern.lastIndex = start;
    const value = tokenPattern.exec(source)[0];
    if (!['$"', '$@"', '@$"'].includes(value)) return value;
    const verbatim = value.includes('@');
    let i = start + value.length;
    while (i < source.length) {
      const c = source[i++];
      if (!verbatim && c === '\\') {
        i++;
      } else if (c === '"') {
        if (!verbatim || source[i] !== '"') break;
        i++;
      } else if (c === '{') {
        if (source[i] === '{') { i++; continue; }
        let depth = 1;
        while (depth && i < source.length) {
          const item = tokenAt(source, i);
          if (item === '{') depth++;
          if (item === '}') depth--;
          i += item.length;
        }
      }
    }
    return source.slice(start, i);
  }

  function lex(source) {
    const tokens = [];
    const stack = [];
    for (let start = 0; start < source.length;) {
      const value = tokenAt(source, start);
      const token = { value, start, end: start + value.length, pair: -1, enclosing: stack.at(-1) };
      start = token.end;
      if (/^(?:\s|\/\/|\/\*)/.test(value)) continue;
      if (openers.has(value)) stack.push(tokens.length);
      if (closers.has(value) && openers.get(tokens[stack.at(-1)]?.value) === value) {
        const opening = stack.pop();
        token.pair = opening;
        tokens[opening].pair = tokens.length;
      }
      tokens.push(token);
    }
    return tokens;
  }

  function ranges(tokens, first, end) {
    const result = [];
    let start = first;
    for (let i = first; i < end; i++) {
      if (tokens[i].pair > i) {
        i = tokens[i].pair;
      } else if (tokens[i].value === ',') {
        result.push([start, i]);
        start = i + 1;
      }
    }
    if (start < end) result.push([start, end]);
    return result;
  }

  function args(tokens, open, names, end = tokens[open]?.pair) {
    if (end <= open || tokens[open]?.value !== '(') throw new Error('Llamada C# incompleta.');
    const result = new Map();
    ranges(tokens, open + 1, end).forEach(([start, stop], i) => {
      const named = tokens[start + 1]?.value === ':';
      const name = named ? tokens[start].value : names[i];
      if (!names.includes(name) || result.has(name)) throw new Error('Argumento C# no reconocido.');
      result.set(name, [start + (named ? 2 : 0), stop]);
    });
    return result;
  }

  function readLiteral(value) {
    if (value.startsWith('@"')) return value.slice(2, -1).replaceAll('""', '"');
    const escapes = { '0': '\0', a: '\x07', b: '\b', e: '\x1b', f: '\f', n: '\n', r: '\r', t: '\t', v: '\v', '"': '"', "'": "'", '\\': '\\' };
    return value.slice(1, -1).replace(/\\(u[0-9a-fA-F]{4}|U[0-9a-fA-F]{8}|x[0-9a-fA-F]{1,4}|.)/g, (_, escape) => {
      if (escape.length > 1) return String.fromCodePoint(parseInt(escape.slice(1), 16));
      if (Object.hasOwn(escapes, escape)) return escapes[escape];
      throw new Error('Secuencia de escape C# no reconocida.');
    });
  }

  function literal(tokens, range, label) {
    if (!range) throw new Error('Falta ' + label + '.');
    const [start, end] = range;
    let result = '';
    for (let i = start; i < end; i += 2) {
      const value = tokens[i].value;
      if (!/^@?"/.test(value) || /^"{3}/.test(value) || value.length < 2 || (i + 1 < end && tokens[i + 1].value !== '+')) {
        throw new Error(label + ' requiere una cadena literal o una concatenación de cadenas literales.');
      }
      result += readLiteral(value);
    }
    if (start >= end || (end - start) % 2 === 0) throw new Error('No se pudo leer ' + label + '.');
    return result;
  }

  function readCode(source, tokens, range) {
    if (!range) return '';
    const [start, end] = range;
    if (start >= end) throw new Error('Argumento vacío.');
    const code = source.slice(tokens[start].start, tokens[end - 1].end);
    return code === 'null' ? '' : code;
  }

  function expressionEnd(tokens, start) {
    let end = start;
    while (end < tokens.length && ![';', '}'].includes(tokens[end].value)) {
      end = tokens[end].pair > end ? tokens[end].pair + 1 : end + 1;
    }
    return end;
  }

  function textChain(tokens, start, end) {
    const decorators = ['SetTextVariable', 'WithCharacter', 'WithGoldIcon', 'ToString'];
    for (let i = start; i < end;) {
      const call = tokens[i + 2];
      if (tokens[i].value !== '.' || !decorators.includes(tokens[i + 1]?.value)
        || call?.value !== '(' || call.pair <= i + 2 || call.pair >= end) return false;
      i = call.pair + 1;
    }
    return true;
  }

  function textReference(tokens, range, definitionAt, depth = 0) {
    if (!range || depth > 8) return null;
    const [start, end] = range;
    if (start >= end) return null;
    if (end - start === 3 && tokens[start].value === 'string' && tokens[start + 1].value === '.' && tokens[start + 2].value === 'Empty') {
      return { id: '', fallback: '' };
    }
    if (tokens[start].value === '(' && tokens[start].pair === end - 1) {
      return textReference(tokens, [start + 1, end - 1], definitionAt, depth + 1);
    }
    if (tokens[start].value === 'new') {
      let type = start + 1;
      if (tokens[type]?.value === 'global' && tokens[type + 1]?.value === ':' && tokens[type + 2]?.value === ':') type += 3;
      while (type + 2 < end && tokens[type + 1].value === '.') type += 2;
      const call = tokens[type + 1];
      if (tokens[type]?.value === 'TextObject' && call?.value === '(' && call.pair > type + 1 && call.pair < end
        && textChain(tokens, call.pair + 1, end)) {
        const [raw] = ranges(tokens, type + 2, call.pair);
        const first = raw && tokens[raw[0] + 1]?.value === ':' ? [raw[0] + 2, raw[1]] : raw;
        return textReference(tokens, first, definitionAt, depth + 1);
      }
    }
    try {
      const text = literal(tokens, range, 'El texto');
      const match = /^\{=([^}]+)\}/.exec(text);
      return { id: match && match[1] !== '!' ? match[1] : '', fallback: match ? text.slice(match[0].length) : text,
        localization: match?.[1] ?? '', textRange: { start: tokens[start].start, end: tokens[end - 1].end } };
    } catch { /* try a field, local variable, or method */ }
    let question;
    let nested = 0;
    for (let i = start; i < end; i++) {
      if (tokens[i].pair > i) { i = tokens[i].pair; continue; }
      if (tokens[i].value === '?' && !['.', '['].includes(tokens[i + 1]?.value)) {
        if (question === undefined) question = i;
        else nested++;
      } else if (question !== undefined && tokens[i].value === ':' && tokens[i - 1]?.value !== ':' && tokens[i + 1]?.value !== ':') {
        if (nested) { nested--; continue; }
        if (question <= start || i === question + 1 || i + 1 === end) return null;
        const whenTrue = textReference(tokens, [question + 1, i], definitionAt, depth + 1);
        const whenFalse = textReference(tokens, [i + 1, end], definitionAt, depth + 1);
        if (whenTrue || whenFalse) return { condition: tokens.slice(start, question).map(token => token.value).join(' '), whenTrue, whenFalse };
        return null;
      }
    }
    let i = start;
    const names = [];
    while (i < end && /^[A-Za-z_]\w*$/.test(tokens[i].value)) {
      names.push(tokens[i++].value);
      if (i === end || tokens[i]?.value !== '.') break;
      i++;
    }
    if (!names.length) return null;
    if (names.at(-1) === 'ToString' && tokens[i]?.value === '(' && tokens[i].pair === i + 1 && i + 2 === end && names.length > 1) {
      return textReference(tokens, [start, i - 2], definitionAt, depth + 1);
    }
    const member = names.join('.');
    if (i === end) {
      const definition = names.length === 1 ? definitionAt?.(tokens[start].value, start) : undefined;
      return definition ? textReference(tokens, definition.range, definitionAt, depth + 1) : { member, arity: null };
    }
    if (tokens[i]?.value !== '(' || tokens[i].pair <= i || tokens[i].pair >= end) return null;
    const close = tokens[i].pair;
    if (!textChain(tokens, close + 1, end)) return null;
    const parameters = ranges(tokens, i + 1, close);
    if (member === 'GameTexts.FindText') {
      try { return { id: literal(tokens, parameters[0], 'La clave de texto'), fallback: '' }; } catch { return null; }
    }
    return { member, arity: parameters.length };
  }

  function localizationIndex(source) {
    const tokens = lex(source);
    const types = new Map();
    const entries = [];
    let definitions;
    for (let i = 0; i < tokens.length; i++) {
      if (!['class', 'struct'].includes(tokens[i].value) || !/^[A-Za-z_]\w*$/.test(tokens[i + 1]?.value ?? '')) continue;
      let body = i + 2;
      while (body < tokens.length && !['{', ';', '}', ')'].includes(tokens[body].value)) body++;
      if (tokens[body]?.value !== '{') continue;
      const parent = types.get(tokens[i].enclosing);
      types.set(body, parent ? parent + '.' + tokens[i + 1].value : tokens[i + 1].value);
    }
    for (let i = 1; i + 2 < tokens.length; i++) {
      const owner = types.get(tokens[i].enclosing);
      if (!owner || !['TextObject', 'string'].includes(tokens[i].value) || !/^[A-Za-z_]\w*$/.test(tokens[i + 1].value)) continue;
      const name = tokens[i + 1].value;
      const isOverride = tokens[i - 1]?.value === 'override';
      let cursor = i + 2;
      let arity = null;
      if (tokens[cursor].value === '(' && tokens[cursor].pair > cursor) {
        arity = ranges(tokens, cursor + 1, tokens[cursor].pair).length;
        cursor = tokens[cursor].pair + 1;
      }
      let reference;
      if (['=', '=>'].includes(tokens[cursor]?.value)) {
        reference = textReference(tokens, [cursor + 1, expressionEnd(tokens, cursor + 1)]);
      } else if (tokens[cursor]?.value === '{' && tokens[cursor].pair > cursor) {
        const end = tokens[cursor].pair;
        const returns = [];
        const getter = tokens[cursor + 1]?.value === 'get' ? cursor + 2 : cursor;
        if (tokens[getter]?.value === '=>') {
          reference = textReference(tokens, [getter + 1, expressionEnd(tokens, getter + 1)]);
        } else if (tokens[getter]?.value === '{') {
          for (let j = getter + 1; j < end; j++) {
            if (tokens[j].value === 'return') returns.push(j);
          }
          if (returns.length === 1 && tokens[returns[0]].enclosing === getter) {
          reference = textReference(tokens, [returns[0] + 1, expressionEnd(tokens, returns[0] + 1)], symbols().definitionAt);
          }
        }
        // Each member is examined once, including properties with a block getter.
        i = end;
      }
      if (reference) entries.push({ owner, name, arity, reference, isOverride });
    }
    return entries;
    function symbols() {
      return definitions ??= sourceSymbols(tokens);
    }
  }

  function textLiteral(tokens, range, allowTextObject = false, extended = false) {
    if (!range) throw new Error('Falta el texto.');
    let [start, end] = range;
    const outer = { start: tokens[start].start, end: tokens[end - 1].end };
    if (extended && tokens[start].value === 'ConversationAnimation' && tokens[start + 1]?.value === '.'
      && ['Tag', 'TagLeading'].includes(tokens[start + 2]?.value) && tokens[start + 3]?.pair === end - 1) {
      [start, end] = ranges(tokens, start + 4, end - 1)[0];
    }
    if (allowTextObject && tokens[start]?.value === 'new' && tokens[start + 1]?.value === 'TextObject'
      && tokens[start + 2]?.pair === end - 1) {
      const values = ranges(tokens, start + 3, end - 1);
      if (values.length !== 1 && !(extended && values.length === 2
        && /^(?:\((?:I?Dictionary)<string,object>\))?null$/.test(tokens.slice(...values[1]).map(token => token.value).join('')))) {
        throw new Error('TextObject con atributos calculados.');
      }
      [start, end] = values[0];
    }
    const value = literal(tokens, [start, end], 'El texto');
    const localized = value.match(/^\{=([^}]+)\}/);
    return {
      localization: localized?.[1] ?? '', text: localized ? value.slice(localized[0].length) : value,
      textRange: { start: tokens[start].start, end: tokens[end - 1].end },
      textOuter: outer,
    };
  }

  function sourceText(source, tokens, range, allowTextObject, extended, symbols) {
    try {
      return textLiteral(tokens, range, allowTextObject, extended);
    } catch (error) {
      const code = extended && readCode(source, tokens, range);
      if (!code) throw error;
      return { localization: '', text: code, computedText: true, reference: textReference(tokens, range, symbols?.definitionAt) };
    }
  }

  function numberValue(value) {
    return /^-?\d[\d_]*$/.test(value) ? Number(value.replaceAll('_', '')) : NaN;
  }

  function flatLine(source, tokens, i, priorityFor, extended, symbols) {
    const method = tokens[i].value;
    const repeat = method === 'AddRepeatablePlayerLine';
    const speaker = method === 'AddDialogLine' ? 'npc' : 'player';
    const names = repeat ? [...flatParams.slice(0, 4), 'continueListingRepeatedObjectsText', 'continueListingOptionOutputToken', ...flatParams.slice(4)]
      : (speaker === 'player' ? [...flatParams, 'persuasionOptionDelegate'] : flatParams);
    const values = args(tokens, i + 1, names);
    const code = key => readCode(source, tokens, values.get(key));
    const string = (key, label) => literal(tokens, values.get(key), label);
    const priorityCode = code('priority');
    const argumentCode = {};
    let template = false;
    function identifier(key, label) {
      try {
        return string(key, label);
      } catch (error) {
        if (!extended || !values.has(key)) throw error;
        const resolved = symbols.resolve(values.get(key));
        argumentCode[key] = code(key);
        if (resolved === undefined || resolved.includes('$')) template = true;
        return resolved ?? symbols.symbol(values.get(key));
      }
    }
    const line = {
      speaker, key: identifier('id', 'El ID'), from: identifier('inputToken', 'El token de entrada'), to: identifier('outputToken', 'El token de salida'),
      ...sourceText(source, tokens, values.get('text'), false, extended, symbols), condition: code('conditionDelegate'), consequence: code('consequenceDelegate'),
      clickable: code('clickableConditionDelegate'), persuasion: code('persuasionOptionDelegate'),
      priority: priorityFor(priorityCode),
      ...(repeat ? { repeat: true } : {}),
    };
    const repeatArgs = repeat ? [code('continueListingRepeatedObjectsText'), code('continueListingOptionOutputToken')] : [];
    return { priorityCode, method, repeatArgs, argumentCode, template, lines: [line] };
  }

  function flow(source, tokens, start, end, priorityFor, generatedToken, extended, symbols) {
    if (tokens[start]?.value !== 'DialogFlow' || tokens[start + 1]?.value !== '.' || tokens[start + 2]?.value !== 'CreateDialogFlow') {
      throw new Error('El flujo se construye fuera de la llamada a AddDialogFlow.');
    }
    const createClose = tokens[start + 3]?.pair;
    const creation = args(tokens, start + 3, ['inputToken', 'priority']);
    const entry = literal(tokens, creation.get('inputToken'), 'El token inicial');
    const priority = priorityFor(readCode(source, tokens, creation.get('priority')));
    const levels = [];
    const lines = [];
    let current = entry;
    let last;

    for (let i = createClose + 1; i < end;) {
      const method = tokens[i + 1]?.value;
      const close = tokens[i + 2]?.pair;
      if (tokens[i]?.value !== '.' || close <= i + 2 || close >= end) throw new Error('Cadena DialogFlow incompleta.');
      const code = range => readCode(source, tokens, range);
      const definition = flowLines.get(method);
      if (definition) {
        const [speaker, option, names] = definition;
        const values = args(tokens, i + 2, names);
        const parent = option ? levels.at(-1) : { token: current };
        if (!parent || (option && parent.speaker !== speaker)) throw new Error('Opción fuera de su bloque DialogFlow.');
        const from = code(values.get('inputToken')) ? literal(tokens, values.get('inputToken'), 'El token de entrada') : parent.token;
        const to = code(values.get('outputToken')) ? literal(tokens, values.get('outputToken'), 'El token de salida') : generatedToken();
        const text = sourceText(source, tokens, values.get(names[0]), true, extended, symbols);
        last = { speaker, from, to, ...text, originalText: code(values.get(names[0])), condition: code(values.get('conditionDelegate')),
          consequence: '', clickable: '', persuasion: '', speakerCallback: code(values.get('speakerDelegate')),
          listener: code(values.get('listenerDelegate')), priority };
        lines.push(last);
        current = to;
      } else if (method === 'BeginPlayerOptions' || method === 'BeginNpcOptions') {
        const values = args(tokens, i + 2, ['inputToken', 'optionUsedOnce']);
        if (values.has('optionUsedOnce') && code(values.get('optionUsedOnce')) !== 'false') {
          throw new Error('El flujo usa opciones de un solo uso.');
        }
        const token = code(values.get('inputToken')) ? literal(tokens, values.get('inputToken'), 'El token de opciones') : current;
        levels.push({ token, speaker: method === 'BeginPlayerOptions' ? 'player' : 'npc' });
      } else if (method === 'EndPlayerOptions' || method === 'EndNpcOptions') {
        args(tokens, i + 2, []);
        const level = levels.pop();
        if (!level || (method === 'EndPlayerOptions') !== (level.speaker === 'player')) throw new Error('Bloques de opciones sin pareja.');
      } else if (flowCallbacks.has(method) && last) {
        const names = { Condition: 'conditionDelegate', Consequence: 'consequenceDelegate', ClickableCondition: 'clickableConditionDelegate' };
        const values = args(tokens, i + 2, [names[method]]);
        if (!values.has(names[method])) throw new Error('Falta el argumento de ' + method + '.');
        last[flowCallbacks.get(method)] = code(values.get(names[method]));
      } else if ((method === 'CloseDialog' || method === 'GotoDialogState' || method === 'GoBackToDialogState') && last) {
        const name = method === 'GoBackToDialogState' ? 'iState' : 'input';
        const values = args(tokens, i + 2, method === 'CloseDialog' ? [] : [name]);
        current = method === 'CloseDialog' ? 'close_window' : literal(tokens, values.get(name), 'El token de destino');
        if (method !== 'GoBackToDialogState') last.to = current;
      } else {
        throw new Error('Operación de DialogFlow no reconocida: ' + method + '.');
      }
      i = close + 1;
    }
    if (!lines.length || levels.length) throw new Error('El flujo no tiene líneas o tiene un bloque sin cerrar.');
    return { entry, start, createClose, lines };
  }

  function methodAt(tokens, index) {
    for (let i = tokens[index]?.enclosing; i !== undefined; i = tokens[i].enclosing) {
      if (tokens[i].value !== '{' || tokens[i - 1]?.value !== ')') continue;
      const open = tokens[i - 1].pair;
      const name = tokens[open - 1]?.value;
      if (!name || ['if', 'foreach', 'for', 'while', 'switch', 'catch', 'using', 'lock'].includes(name)) continue;
      if (/^\w+$/.test(name)) return { name, open, body: i, type: tokens[open - 2]?.value };
    }
    return null;
  }

  function typeScopes(tokens) {
    const namespaces = new Map();
    const types = new Map();
    let fileNamespace = '';
    for (let i = 0; i < tokens.length; i++) {
      const { value, enclosing } = tokens[i];
      if (value === 'namespace') {
        let end = i + 2;
        while (tokens[end]?.value === '.' && /^\w+$/.test(tokens[end + 1]?.value ?? '')) end += 2;
        const name = tokens.slice(i + 1, end).map(token => token.value).join('');
        const qualified = [namespaces.get(enclosing) ?? fileNamespace, name].filter(Boolean).join('.');
        if (tokens[end]?.value === '{') namespaces.set(end, qualified);
        if (tokens[end]?.value === ';') fileNamespace = qualified;
      } else if (['class', 'struct', 'interface'].includes(value) && /^\w+$/.test(tokens[i + 1]?.value ?? '')) {
        let body = i + 2;
        while (body < tokens.length && !['{', ';', '}', ')'].includes(tokens[body].value)) body++;
        if (tokens[body]?.value !== '{' || tokens[body].pair < body) continue;
        const prefix = types.get(enclosing)?.name ?? namespaces.get(enclosing) ?? fileNamespace;
        const name = [prefix, tokens[i + 1].value].filter(Boolean).join('.');
        const partial = tokens[i - 1]?.value === 'partial' && tokens[i + 2]?.value !== '<';
        types.set(body, { name, partial });
      }
    }
    return types;
  }

  function containingType(tokens, types, index) {
    for (let scope = tokens[index]?.enclosing; scope !== undefined; scope = tokens[scope].enclosing) {
      if (types.has(scope)) return types.get(scope);
    }
    return null;
  }

  function sourceSymbols(tokens) {
    const definitions = new Map();
    const callSites = new Map();
    const inRoleHub = tokens.some((token, i) => token.value === 'class' && tokens[i + 1]?.value === 'RoleHub');
    for (let i = 1; i + 2 < tokens.length; i++) {
      const name = tokens[i].value;
      if (!/^[A-Za-z_]\w*$/.test(name)) continue;
      if (['string', 'var', 'TextObject'].includes(tokens[i - 1].value) && tokens[i + 1].value === '=') {
        const end = expressionEnd(tokens, i + 2);
        if (tokens[end]?.value === ';') {
          if (!definitions.has(name)) definitions.set(name, []);
          const modifier = tokens[i - 2]?.value;
          definitions.get(name).push({ at: i, range: [i + 2, end], member: ['const', 'readonly'].includes(modifier), constant: modifier === 'const' });
        }
      }
      const close = tokens[i + 1].pair;
      if (tokens[i + 1].value === '(' && close > i && tokens[close + 1]?.value === ';') {
        if (!callSites.has(name)) callSites.set(name, []);
        callSites.get(name).push(i);
      }
    }
    function visible(index, owner) {
      for (let scope = tokens[index]?.enclosing; scope !== undefined; scope = tokens[scope].enclosing) {
        if (scope === owner) return true;
      }
      return owner === undefined;
    }
    const definitionAt = (name, start) => definitions.get(name)?.findLast(item => (item.at < start || item.member) && visible(start, tokens[item.at].enclosing));
    function resolve(range, depth = 0) {
      if (!range || depth > 12) return undefined;
      try { return literal(tokens, range, 'El argumento'); } catch { /* continue with symbols */ }
      const [start, end] = range;
      if (tokens[start]?.value === '(' && tokens[start].pair === end - 1) return resolve([start + 1, end - 1], depth + 1);
      for (let i = end - 1; i >= start; i--) {
        if (tokens[i].pair >= start && tokens[i].pair < i) { i = tokens[i].pair; continue; }
        if (tokens[i].value === '+') {
          const left = resolve([start, i], depth + 1);
          const right = resolve([i + 1, end], depth + 1);
          if (left !== undefined && right !== undefined) return left + right;
          return undefined;
        }
      }
      const tag = tokens[start]?.value;
      const helper = tag === 'RoleHub' && tokens[start + 1]?.value === '.' ? start + 2 : (inRoleHub ? start : -1);
      if (helper >= start && tokens[helper + 1]?.value === '(' && tokens[helper + 1].pair === end - 1) {
        const method = tokens[helper].value;
        const role = resolve([helper + 2, end - 1], depth + 1);
        const suffix = { EntryId: '_entry', ReceiverToken: '', OptionsToken: '_options', ReturnToken: '_return' };
        const courted = { EntryId: 're_dat_player_callon_entry', ReceiverToken: 're_dat_callon_hub', OptionsToken: 're_dat_callon_options', ReturnToken: 're_dat_callon_return' };
        if (role && Object.hasOwn(suffix, method)) return role === 'courted' ? courted[method] : 're_hub_' + role + suffix[method];
      }
      if (end - start === 5 && tag === 'RoleHub' && tokens[start + 2]?.value === 'Role') return tokens[start + 4].value.toLowerCase();
      if (end - start !== 1 || !/^[A-Za-z_]\w*$/.test(tag)) return undefined;
      const definition = definitionAt(tag, start);
      if (definition) return resolve(definition.range, depth + 1) ?? symbol(range);
      const method = methodAt(tokens, start);
      if (method) {
        const params = ranges(tokens, method.open + 1, tokens[method.open].pair);
        const parameter = params.findIndex(([, stop]) => tokens[stop - 1].value === tag);
        const calls = callSites.get(method.name) ?? [];
        if (parameter >= 0 && calls.length === 1) {
          const call = calls[0];
          const value = resolve(ranges(tokens, call + 2, tokens[call + 1].pair)[parameter], depth + 1);
          if (value !== undefined) return value;
        }
      }
      return tag === 'role' ? '$role$' : symbol(range);
    }
    function symbol([start, end]) {
      const expression = tokens.slice(start, end).map(token => token.value).join('');
      const scope = methodAt(tokens, start)?.name ?? 'clase';
      const label = (scope + '_' + expression).replace(/[^\w]+/g, '_').slice(0, 130);
      // Keep long or non-identical expressions with similar labels apart.
      let hash = 0;
      for (const char of expression) hash = ((hash << 5) - hash + char.charCodeAt(0)) >>> 0;
      return '$' + label + '_' + hash.toString(36) + '$';
    }
    return { resolve, symbol, definitionAt, callSites, visible };
  }

  function forwardingDefinition(source, tokens, method, register, line, receiver) {
    const parameters = new Map();
    for (const [start, end] of ranges(tokens, method.open + 1, tokens[method.open].pair)) {
      let equals = start;
      while (equals < end && tokens[equals].value !== '=') equals++;
      const name = tokens[equals - 1]?.value;
      const type = tokens.slice(start, equals - 1).map(token => token.value).join('');
      if (!/^\w+$/.test(name ?? '') || !/^\w+(?:\.\w+)*$/.test(type)) throw new Error('Firma auxiliar no reconocida.');
      parameters.set(name, equals < end ? [equals + 1, end] : undefined);
    }
    const forwarded = args(tokens, register + 1, flatParams);
    const parameterName = range => range && range[1] - range[0] === 1 && parameters.has(tokens[range[0]].value)
      ? tokens[range[0]].value : undefined;
    // The guard is supplied by the helper itself, including for newly added lines.
    const consequence = forwarded.get('consequenceDelegate');
    const [guard, end] = consequence ?? [];
    let previewParameter;
    if (receiver && tokens[guard]?.value === 'PreviewSafe' && tokens[guard + 1]?.pair === end - 1) {
      const operands = ranges(tokens, guard + 2, end - 1);
      const callback = parameterName(operands[0]);
      const preview = parameterName(operands[1]);
      if (operands.length === 2 && callback && preview && callback !== preview
        && readCode(source, tokens, parameters.get(preview)) === 'false') {
        forwarded.set('consequenceDelegate', operands[0]);
        previewParameter = preview;
      }
    }
    const textParameter = parameterName(forwarded.get('text'));
    const destinationParameter = parameterName(forwarded.get('outputToken'));
    const usedElsewhere = (name, except) => (name === previewParameter && except !== 'consequenceDelegate')
      || [...forwarded].some(([key, range]) => key !== except && tokens.slice(...range).some(token => token.value === name));
    if (!textParameter || usedElsewhere(textParameter, 'text') || (receiver && usedElsewhere(receiver))) return null;
    const canRedirect = destinationParameter && !usedElsewhere(destinationParameter, 'outputToken');
    const writer = forwardingWriter(tokens, line, method.name, parameters, forwarded, parameterName, usedElsewhere, receiver);
    return { source, tokens, name: method.name, parameters, forwarded, parameterName, textParameter, destinationParameter, canRedirect, writer, line, receiver,
      minVersion: previewParameter ? 5 : 4 };
  }

  function forwardedCall(source, tokens, call, definition, symbols, lineAt, owner, version) {
    const supplied = args(tokens, call + 1, [...definition.parameters.keys()]);
    const code = key => {
      const range = definition.forwarded.get(key);
      const name = definition.parameterName(range);
      return supplied.has(name) ? readCode(source, tokens, supplied.get(name))
        : readCode(definition.source, definition.tokens, name ? definition.parameters.get(name) : range);
    };
    function identifier(key) {
      const [start, end] = definition.forwarded.get(key);
      let value = '';
      for (let i = start; i < end; i += 2) {
        if (i + 1 < end && definition.tokens[i + 1].value !== '+') throw new Error('Ruta auxiliar calculada.');
        const name = definition.parameterName([i, i + 1]);
        value += supplied.has(name) ? suppliedIdentifier(supplied.get(name))
          : literal(definition.tokens, name ? definition.parameters.get(name) : [i, i + 1], 'La ruta auxiliar');
      }
      return value;
    }
    function suppliedIdentifier(range) {
      const [start, end] = range;
      const constant = version >= 5 && end - start === 1 && symbols.definitionAt(tokens[start].value, start);
      return literal(tokens, constant?.constant ? constant.range : range, 'La ruta auxiliar');
    }
    const text = sourceText(source, tokens, supplied.get(definition.textParameter), false, true, symbols);
    const end = tokens[call + 1].pair;
    const destination = definition.canRedirect && supplied.get(definition.destinationParameter);
    const receiver = definition.receiver && readCode(source, tokens, supplied.get(definition.receiver));
    if (definition.receiver && !receiver) throw new Error('Falta el receptor del registro auxiliar.');
    const line = {
      speaker: definition.line.speaker, key: identifier('id'), from: identifier('inputToken'), to: identifier('outputToken'),
      ...text, condition: code('conditionDelegate'), consequence: code('consequenceDelegate'),
      clickable: code('clickableConditionDelegate'), persuasion: '', priority: definition.line.priority,
    };
    const destinationRange = destination ? { start: tokens[destination[0]].start, end: tokens[destination[1] - 1].end } : null;
    const standalone = tokens[call].enclosing === owner && ['{', '}', ';'].includes(tokens[call - 1]?.value);
    const writer = !receiver || /^@?\w+$/.test(receiver) ? definition.writer : null;
    return { kind: 'forwarded', template: true, origin: definition.name, lines: [line], destinationRange, owner, writer,
      forwardedReceiver: receiver, statementEnd: standalone ? tokens[end + 1].end : undefined,
      start: tokens[call].start, end: tokens[end].end, lineNumber: lineAt(call) };
  }

  function expandLocalRegistrations(source, tokens, slots, symbols, lineAt, warn) {
    const candidates = slots.filter(slot => {
      if (slot.kind !== 'flat' || slot.lines[0].repeat) return false;
      const { local } = slot;
      return local && local.body + 1 === local.receiver && tokens[local.body].pair === local.end + 2;
    });

    return slots.flatMap(slot => {
      if (!candidates.includes(slot)) return [slot];
      const { method, owner, register } = slot.local;
      if (candidates.some(other => other !== slot && other.local.method.name === method.name && other.local.owner === owner)) return [slot];
      const calls = (symbols.callSites.get(method.name) ?? []).filter(call => tokens[call - 1]?.value !== '.'
        && symbols.visible(call, owner) && !symbols.visible(call, method.body));
      if (!calls.length) return [slot];

      try {
        const definition = forwardingDefinition(source, tokens, method, register, slot.lines[0]);
        return definition ? calls.map(call => forwardedCall(source, tokens, call, definition, symbols, lineAt, owner)) : [slot];
      } catch (error) {
        warn(slot.lineNumber, method.name, error.message);
        return [slot];
      }
    });
  }

  function assignWriters(slots) {
    const writersByScope = new Map();
    for (const { owner, writer } of slots) {
      if (!writer) continue;
      if (!writersByScope.has(owner)) writersByScope.set(owner, new Set());
      writersByScope.get(owner).add(writer);
    }
    for (const slot of slots) {
      const writer = slot.writer;
      if (!slot.statementEnd || !writer) continue;
      const alternatives = [...writersByScope.get(slot.owner)].filter(other => other.speaker !== writer.speaker
        && Boolean(other.receiver) === Boolean(writer.receiver) && other.prefix === writer.prefix && other.suffix === writer.suffix);
      slot.writers = alternatives.length === 1 ? [writer, alternatives[0]] : [writer];
    }
  }

  function forwardingWriter(tokens, { speaker, priority }, name, parameters, forwarded, parameterName, usedElsewhere, receiver) {
    const [start, end] = forwarded.get('id') ?? [];
    const from = parameterName(forwarded.get('inputToken'));
    const to = parameterName(forwarded.get('outputToken'));
    const text = parameterName(forwarded.get('text'));
    if (!from || !to || !text || start === undefined || (end - start) % 2 !== 1) return null;
    let id;
    let prefix = '';
    let suffix = '';
    try {
      for (let i = start; i < end; i += 2) {
        if (i + 1 < end && tokens[i + 1].value !== '+') return null;
        const parameter = parameterName([i, i + 1]);
        if (parameter) {
          if (id) return null;
          id = parameter;
        } else {
          const value = literal(tokens, [i, i + 1], 'El ID');
          if (id) suffix += value;
          else prefix += value;
        }
      }
    } catch { return null; }
    const required = { id, inputToken: from, outputToken: to, text };
    if (!id || new Set(Object.values(required)).size !== 4
      || Object.entries(required).some(([key, parameter]) => usedElsewhere(parameter, key))) return null;

    const callbacks = {};
    for (const [property, key] of [['condition', 'conditionDelegate'], ['consequence', 'consequenceDelegate'], ['clickable', 'clickableConditionDelegate']]) {
      const range = forwarded.get(key);
      if (!range || (range[1] - range[0] === 1 && tokens[range[0]].value === 'null')) continue;
      const parameter = parameterName(range);
      if (!parameter || usedElsewhere(parameter, key)) return null;
      callbacks[property] = parameter;
    }
    const mapped = new Set([receiver, ...Object.values(required), ...Object.values(callbacks)]);
    if ([...parameters].some(([parameter, fallback]) => !mapped.has(parameter) && !fallback)) return null;
    return { speaker, priority, name, from, to, text, id, prefix, suffix, callbacks, receiver };
  }

  function companionTopicTemplate(declaration, wrappers) {
    const npc = wrappers.get(topicOwner + '.Npc');
    const reply = wrappers.get(topicOwner + '.Reply');
    if (!declaration || !npc || !reply) return null;
    const { tokens, method } = declaration;
    const { open, body } = method;
    const parameters = ranges(tokens, open + 1, tokens[open].pair);
    if (tokens[body].value !== '{' || parameters.length !== topicParams.length) return null;
    for (const [index, range] of parameters.entries()) {
      const words = tokens.slice(...range).map(token => token.value);
      if (topicParams[index] === 'activity') {
        if (words.join(' ') !== 'bool activity = false') return null;
      } else if (words.at(-1) !== topicParams[index]) return null;
    }

    // Match the shared registration layout and read its two common texts from C#.
    const expected = lex(`
      RegisterInteractionPrompt(topic, prompt);
      string token = "cs_" + id + "_open";
      string offeredQuestion = "cs_" + id + "_offered_question";
      Reply(starter, id + "_ask", activity ? "cs_topics_activity" : "cs_topics_chat", token, label, () => TopicAvailable(topic));
      Npc(starter, id + "_start", "start", offeredQuestion, INTRO, condition: () => _openingTopic == topic && IsTalkingToYsmay());
      Reply(starter, id + "_offered_ask", offeredQuestion, token, label);
      Reply(starter, id + "_offered_later", offeredQuestion, "close_window", LATER);
      Npc(starter, id + "_manual", token, choices, opening);
    `);
    if (tokens[body].pair !== body + 1 + expected.length) return null;
    const shared = new Map();
    for (const [index, { value }] of expected.entries()) {
      const at = body + 1 + index;
      if (value === 'INTRO' || value === 'LATER') {
        const reference = textReference(tokens, [at, at + 1]);
        if (!reference?.textRange) return null;
        const { textRange, ...text } = reference;
        shared.set(value, text);
      } else if (tokens[at].value !== value) return null;
    }
    return { npc: npc.writer, reply: reply.writer, introText: shared.get('INTRO'), laterText: shared.get('LATER') };
  }

  function companionTopicSlots(source, tokens, call, template, lineNumber) {
    const values = args(tokens, call + 1, topicParams);
    const id = literal(tokens, values.get('id'), 'El ID del tema');
    const choices = values.get('choices');
    const destination = literal(tokens, choices, 'El destino del tema');
    const topicRange = values.get('topic');
    const topic = topicRange && tokens.slice(...topicRange).map(token => token.value).join('');
    const activity = values.has('activity') ? readCode(source, tokens, values.get('activity')) : 'false';
    if (!/^Topic\.\w+$/.test(topic ?? '') || !['true', 'false'].includes(activity)) throw new Error('La ruta del tema se calcula en C#.');
    const open = `cs_${id}_open`;
    const offered = `cs_${id}_offered_question`;
    const start = tokens[call].start;
    const end = tokens[tokens[call + 1].pair].end;
    const origin = 'RegisterTopic';
    const field = name => {
      const reference = textReference(tokens, values.get(name));
      if (!reference?.textRange) throw new Error('El tema necesita un texto literal para «' + name + '».');
      return reference;
    };
    const label = field('label');
    const opening = field('opening');
    const destinationRange = { start: tokens[choices[0]].start, end: tokens[choices[1] - 1].end };
    const { npc, reply, introText, laterText } = template;
    const make = (writer, suffix, from, to, reference, condition = '', range = null) => ({
      kind: 'forwarded', template: true, origin, start, end, lineNumber, destinationRange: range,
      lines: [{ speaker: writer.speaker, key: writer.prefix + id + suffix + writer.suffix, from, to,
        text: reference?.fallback || '', localization: '', computedText: true, reference,
        condition, consequence: '', clickable: '', persuasion: '', priority: writer.priority }],
    });
    return [
      { ...make(reply, '_ask', activity === 'true' ? 'cs_topics_activity' : 'cs_topics_chat', open, label, `() => TopicAvailable(${topic})`), sharedMenu: true },
      make(npc, '_start', 'start', offered, introText, `() => _openingTopic == ${topic} && IsTalkingToYsmay()`),
      make(reply, '_offered_ask', offered, open, label),
      make(reply, '_offered_later', offered, 'close_window', laterText),
      make(npc, '_manual', open, destination, opening, '', destinationRange),
    ];
  }

  function partialWorkspace(files) {
    const sources = new Map();
    const declarations = new Map();
    for (const { source } of files) {
      if (!/\bpartial\b/.test(source)) continue;
      const tokens = lex(source);
      const types = typeScopes(tokens);
      if (![...types.values()].some(type => type.partial)) continue;
      sources.set(source, { types, tokens, wrappers: new Map(), localNames: new Set() });
      for (let i = 1; i < tokens.length; i++) {
        const name = tokens[i].value;
        const open = tokens[i + 1];
        if (!/^\w+$/.test(name) || open?.value !== '(' || open.pair < i
          || !['{', '=>'].includes(tokens[open.pair + 1]?.value) || tokens[i - 1].value === 'new') continue;
        const owner = types.get(tokens[i].enclosing);
        if (owner?.partial) {
          const key = owner.name + '.' + name;
          if (!declarations.has(key)) declarations.set(key, []);
          declarations.get(key).push({ source, tokens, method: { name, open: i + 1, body: open.pair + 1 } });
        } else if (tokens[i - 1].value === 'void') {
          sources.get(source).localNames.add(name);
        }
      }
    }
    const wrappers = new Map();
    for (const [key, overloads] of declarations) {
      if (overloads.length !== 1) continue;
      const [{ source, tokens, method }] = overloads;
      const { open, body } = method;
      const register = body + 3;
      const receiver = tokens[body + 1]?.value;
      const name = tokens[register]?.value;
      const close = tokens[register + 1]?.pair;
      if (tokens[open - 2]?.value !== 'void' || tokens[body].value !== '{' || !/^\w+$/.test(receiver ?? '')
        || tokens[body + 2]?.value !== '.' || !['AddDialogLine', 'AddPlayerLine'].includes(name)
        || tokens[register + 1]?.value !== '(' || tokens[close + 1]?.value !== ';' || tokens[body].pair !== close + 2) continue;
      const receiverParameter = ranges(tokens, open + 1, tokens[open].pair).some(([first, end]) => {
        if (end - first < 2 || tokens[end - 1].value !== receiver) return false;
        const type = readCode(source, tokens, [first, end - 1]);
        return /^(?:\w+\s*\.\s*)*CampaignGameStarter$/.test(type);
      });
      if (!receiverParameter || /^\s*#/m.test(source.slice(tokens[body].end, tokens[close].end))) continue;
      try {
        const priorityCode = readCode(source, tokens, args(tokens, register + 1, flatParams).get('priority'));
        const speaker = name === 'AddDialogLine' ? 'npc' : 'player';
        const definition = forwardingDefinition(source, tokens, method, register,
          { speaker, priority: priorityResolver(tokens)(priorityCode) }, receiver);
        if (!definition?.writer) continue;
        wrappers.set(key, definition);
        sources.get(source).wrappers.set(tokens[body + 1].start, definition.minVersion);
      } catch {
        // Leave signatures outside the supported forwarding pattern as ordinary C#.
      }
    }
    const topicDeclarations = declarations.get(topicOwner + '.RegisterTopic') ?? [];
    const topicDeclaration = topicDeclarations.length === 1 ? topicDeclarations[0] : null;
    const topic = companionTopicTemplate(topicDeclaration, wrappers);
    if (topic) sources.get(topicDeclaration.source).topicBody = topicDeclaration.method.body;
    return { sources, wrappers, topic };
  }

  function expandPartialRegistrations(source, index, workspace, symbols, lineAt, warn, version) {
    const { tokens, types, localNames } = index;
    const slots = [];
    for (const [name, calls] of symbols.callSites) {
      if (localNames.has(name)) continue;
      for (const call of calls) {
        if (!['{', '}', ';', ')', 'else', ':'].includes(tokens[call - 1]?.value)) continue;
        const type = containingType(tokens, types, call);
        if (!type?.partial) continue;
        const definition = workspace.wrappers.get(type.name + '.' + name);
        const topic = version >= 5 && type.name === topicOwner && workspace.topic;
        const topicCall = topic && name === 'RegisterTopic';
        if (!topicCall && (!definition || definition.minVersion > version)) continue;
        const owner = methodAt(tokens, call)?.body;
        if (owner === undefined || (topic && owner === index.topicBody)) continue;
        try {
          if (topicCall) slots.push(...companionTopicSlots(source, tokens, call, topic, lineAt(call)));
          else slots.push(forwardedCall(source, tokens, call, definition, symbols, lineAt, owner, version));
        } catch (error) {
          warn(lineAt(call), name, error.message);
        }
      }
    }
    return slots;
  }

  function issueRegistrations(source, tokens, symbols, lineAt) {
    const slots = [];
    for (let i = 2; i + 2 < tokens.length; i++) {
      const origin = tokens[i].value;
      const definition = issueOffer.get(origin);
      if (!definition || tokens[i - 2].value !== 'override' || tokens[i - 1].value !== 'TextObject'
        || tokens[i + 1].value !== '=>') continue;
      const end = expressionEnd(tokens, i + 2);
      if (end === i + 2 || tokens[end]?.value !== ';' || tokens[i + 2].value === 'null') continue;
      const [speaker, from, to] = definition;
      const line = { speaker, from, to, key: origin, ...sourceText(source, tokens, [i + 2, end], true, true, symbols),
        condition: '', consequence: '', clickable: '', persuasion: '', priority: '100' };
      slots.push({ kind: 'issue-text', template: true, origin, lines: [line], start: tokens[i].start, lineNumber: lineAt(i) });
    }
    return slots;
  }

  function priorityResolver(tokens) {
    const constants = new Map();
    for (let i = 0; i + 5 < tokens.length; i++) {
      if (tokens[i].value !== 'const' || tokens[i + 1].value !== 'int' || tokens[i + 3].value !== '=') continue;
      const end = tokens[i + 4].value === '-' ? i + 6 : i + 5;
      if (tokens[end]?.value !== ';') continue;
      const value = tokens.slice(i + 4, end).map(token => token.value).join('');
      if (Number.isInteger(numberValue(value))) constants.set(tokens[i + 2].value, numberValue(value));
    }
    return value => {
      const priority = constants.get(value) ?? numberValue(value);
      return Number.isInteger(priority) && priority >= -2147483648 && priority <= 2147483647 ? String(priority) : '100';
    };
  }

  function parse(source, name, version = 1, workspace) {
    const extended = version >= 2;
    const partial = version >= 4 ? workspace?.sources.get(source) : undefined;
    const tokens = partial?.tokens ?? lex(source);
    const warnings = [];
    const slots = [];
    const symbols = extended ? sourceSymbols(tokens) : null;
    const references = [];
    const factories = new Set();
    const methods = extended ? ['AddDialogLine', 'AddPlayerLine', 'AddDialogFlow', 'AddRepeatablePlayerLine']
      : ['AddDialogLine', 'AddPlayerLine', 'AddDialogFlow'];
    const questFields = new Set(['OfferDialogFlow', 'DiscussDialogFlow', 'QuestCharacterDialogFlow']);
    const priorityFor = priorityResolver(tokens);
    const prefix = 'cq_forge_' + name.replace(/\.cs$/i, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 50) + '_';
    let flowNumber = 0;

    function flowSlot(start, end, lineNumber, origin) {
      let counter = 0;
      const generatedToken = () => {
        let token;
        do { token = prefix + flowNumber + '_' + ++counter; } while (source.includes(token));
        return token;
      };
      const parsed = flow(source, tokens, start, end, priorityFor, generatedToken, extended, symbols);
      return { kind: 'flow', ...parsed, start: tokens[start].start, end: tokens[end - 1].end, lineNumber, origin,
        creation: source.slice(tokens[start].start, tokens[parsed.createClose].end) };
    }

    const lineAt = index => source.slice(0, tokens[index].start).split(/\r\n|\r|\n/).length;
    const warn = (line, label, message) => warnings.push('Línea ' + line + ' · ' + label + ' · ' + message + ' Se conserva el código original.');

    for (let i = 2; i < tokens.length; i++) {
      const method = tokens[i].value;
      if (extended && method === 'DialogFlow' && tokens[i + 2]?.value === 'CreateDialogFlow') {
        const owner = methodAt(tokens, i);
        const field = tokens[i - 1].value === '=' ? tokens[i - 2].value : '';
        const factory = tokens[i - 1].value === 'return' && owner?.type === 'DialogFlow' ? owner.name : '';
        const local = field && ['DialogFlow', 'var'].includes(tokens[i - 3]?.value) ? field : '';
        const origin = questFields.has(field) ? field : (factory || local);
        if (!origin) continue;
        const start = i;
        let end = tokens[i + 3]?.pair + 1;
        while (tokens[end]?.value === '.' && tokens[end + 2]?.value === '(' && tokens[end + 2].pair > end + 2) {
          end = tokens[end + 2].pair + 1;
        }
        if (tokens[end]?.value !== ';') continue;
        flowNumber++;
        const lineNumber = lineAt(i);
        try {
          slots.push(flowSlot(start, end, lineNumber, origin));
          factories.add(origin);
        } catch (error) { warn(lineNumber, origin, error.message); }
        i = end;
        continue;
      }
      if (!methods.includes(method)
        || tokens[i - 1].value !== '.' || tokens[i + 1]?.value !== '(') continue;
      if (method === 'AddDialogFlow') flowNumber++;
      const end = tokens[i + 1].pair;
      const lineNumber = lineAt(i);
      try {
        if (end <= i || tokens[end + 1]?.value !== ';') throw new Error('El registro debe ser una instrucción independiente.');
        const body = source.slice(tokens[i + 1].start, tokens[end].end);
        if (/^\s*#/m.test(body)) throw new Error('El registro contiene directivas de preprocesador.');
        let slot;
        if (method === 'AddDialogFlow') {
          const values = args(tokens, i + 1, ['dialogFlow', 'relatedObject']);
          const [flowStart, flowEnd] = values.get('dialogFlow') ?? [];
          if (extended && tokens[flowStart]?.value !== 'DialogFlow') {
            const expression = readCode(source, tokens, values.get('dialogFlow'));
            const reference = expression.match(/^(?:this\.)?([A-Za-z_]\w*)(?:\s*\(|$)/)?.[1];
            references.push({ reference, lineNumber, at: i });
            i = end;
            continue;
          }
          slot = flowSlot(flowStart, flowEnd, lineNumber);
        } else {
          let receiverStart = i - 2;
          while (tokens[receiverStart - 1]?.value === '.' && receiverStart >= 2) receiverStart -= 2;
          const wrapperVersion = partial?.wrappers.get(tokens[receiverStart].start);
          if (wrapperVersion && wrapperVersion <= version) { i = end; continue; }
          const receiver = tokens.slice(receiverStart, i - 1).map(token => token.value).join('');
          if (!/^(?:@?[\p{L}_][\p{L}\p{N}_]*\.)*@?[\p{L}_][\p{L}\p{N}_]*$/u.test(receiver)
            || !['{', '}', ';', ')', 'else'].includes(tokens[receiverStart - 1]?.value) && receiverStart !== 0) {
            throw new Error('El receptor del registro no es un identificador o una propiedad.');
          }
          const scope = version >= 3 && methodAt(tokens, receiverStart);
          const parent = scope && methodAt(tokens, scope.open - 1);
          const local = parent && scope.type === 'void' ? { method: scope, body: scope.body, owner: tokens[scope.open - 1].enclosing,
            receiver: receiverStart, register: i, end } : null;
          slot = { kind: 'flat', receiver, start: tokens[receiverStart].start, end: tokens[end].end, local,
            ...flatLine(source, tokens, i, priorityFor, extended, symbols) };
        }
        slots.push({ ...slot, lineNumber, statementEnd: tokens[end + 1].end });
      } catch (error) {
        warn(lineNumber, method, error.message);
      }
      if (end > i) i = end;
    }
    for (const ref of references) {
      if (factories.has(ref.reference)) continue;
      const scope = methodAt(tokens, ref.at);
      const alias = scope && tokens.findIndex((token, i) => i > scope.body && i < ref.at && token.value === ref.reference
        && tokens[i + 1]?.value === '=' && tokens[i + 3]?.value === '(' && token.enclosing === scope.body);
      if (alias > 0 && factories.has(tokens[alias + 2].value)) continue;
      warn(ref.lineNumber, 'AddDialogFlow', 'No se pudo localizar la construcción del flujo.');
    }
    if (version < 3) return { slots, warnings };
    const expanded = expandLocalRegistrations(source, tokens, slots, symbols, lineAt, warn);
    if (partial) expanded.push(...expandPartialRegistrations(source, partial, workspace, symbols, lineAt, warn, version));
    assignWriters(expanded);
    expanded.push(...issueRegistrations(source, tokens, symbols, lineAt));
    expanded.sort((a, b) => a.start - b.start);
    let count = 0;
    for (const slot of expanded) {
      if (slot.kind === 'forwarded') slot.originalId = 'linea_' + (count + 1);
      count += slot.lines.length;
    }
    return { slots: expanded, warnings };
  }

  function build(source, filename, parsed) {
    const byToken = new Map();
    function find(token) {
      if (!byToken.has(token)) {
        const id = 'estado_' + (byToken.size + 1);
        byToken.set(token, { id, token, title: token, x: 0, y: 0, external: true });
      }
      return byToken.get(token);
    }
    const lines = [];
    const bySource = new Map();
    for (const [slot, registration] of parsed.slots.entries()) {
      for (const raw of registration.lines) {
        const { from, to, textRange, textOuter, originalText, reference, ...data } = raw;
        const sourceState = find(from);
        const destination = find(to);
        const id = 'linea_' + (lines.length + 1);
        const line = { id, ...data, key: data.key ?? 'cq_forge_' + id, slot, source: sourceState.id, destination: destination.id };
        lines.push(line);
        sourceState.external = false;
        if (!bySource.has(sourceState.id)) bySource.set(sourceState.id, []);
        bySource.get(sourceState.id).push(line);
      }
    }
    const states = [...byToken.values()];
    const incoming = new Set(lines.map(line => line.destination));
    const start = byToken.get('start');
    const entry = (start && !start.external ? start.id : undefined)
      ?? states.find(state => !incoming.has(state.id) && !state.external)?.id ?? lines[0].source;
    const levels = new Map();
    const ids = new Map(states.map(state => [state.id, state]));
    let nextColumn = 0;
    for (const root of [entry, ...states.map(state => state.id)]) {
      if (levels.has(root)) continue;
      levels.set(root, nextColumn);
      const pending = [root];
      for (let i = 0; i < pending.length; i++) {
        const level = levels.get(pending[i]);
        nextColumn = Math.max(nextColumn, level + 1);
        for (const line of bySource.get(pending[i]) ?? []) {
          if (levels.has(line.destination) || ids.get(line.destination).external) continue;
          levels.set(line.destination, level + 1);
          pending.push(line.destination);
        }
      }
      if (ids.get(root).external) levels.set(root, nextColumn++);
    }
    const bottoms = new Map();
    for (const state of states) {
      const group = bySource.get(state.id) ?? [];
      const first = group[0];
      const label = state.token.startsWith('cq_forge_') && first ? (first.localization || first.text.split('\n')[0]) : state.token;
      state.title = state.token === 'close_window' ? 'Cerrar conversación' : state.token === 'start' ? 'Inicio del encuentro'
        : label.replaceAll('_', ' ').slice(0, 100);
      const col = levels.get(state.id);
      state.x = col * 292;
      state.y = bottoms.get(col) ?? 0;
      bottoms.set(col, state.y + 105 + 51 * group.length);
    }
    return { version: 1, name: filename.replace(/\.cs$/i, '').slice(0, 100), entry, states, lines, csharp: { filename, source } };
  }

  function importFile(source, filename, workspace = partialWorkspace([{ source }])) {
    const version = workspace.sources.has(source) ? 5 : 3;
    const parsed = parse(source, filename, version, workspace);
    if (!parsed.slots.length) throw new Error(parsed.warnings[0] || 'No se encontraron registros de diálogos de Bannerlord.');
    const project = build(source, filename, parsed);
    project.csharp.parser = version;
    if (project.states.length > 250 || project.lines.length > 1000) throw new Error('El archivo supera el tamaño de grafo admitido.');
    analysis.set(project.csharp, parsed);
    return project;
  }

  function registrations(document, workspace) {
    if (!analysis.has(document)) {
      if (document.parser >= 4) workspace ??= partialWorkspace([document]);
      analysis.set(document, parse(document.source, document.filename, document.parser, workspace));
    }
    return analysis.get(document);
  }

  function localizationReferences(document) {
    const result = new Map();
    let index = 0;
    for (const slot of registrations(document).slots) {
      for (const line of slot.lines) {
        index++;
        if (line.reference) result.set('linea_' + index, line.reference);
      }
    }
    return result;
  }

  function expressionIsBalanced(code) {
    if (!code) return true;
    const tokens = lex(code);
    if (!tokens.length) return false;
    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i].pair > i) i = tokens[i].pair;
      else if (openers.has(tokens[i].value) || closers.has(tokens[i].value) || [',', ';', '#', '"', "'"].includes(tokens[i].value)) return false;
    }
    return true;
  }

  function fileEdits(project, quote) {
    const { source, filename } = project.csharp;
    const parsed = registrations(project.csharp);
    if (!parsed.slots.length || project.lines.some(line => !parsed.slots[line.slot])) {
      throw new Error('No se pudieron identificar los registros originales de este proyecto.');
    }
    const original = build(source, filename, parsed);
    const tokensFor = data => new Map(data.states.map(state => [state.id, state.token]));
    const tokens = tokensFor(project);
    const originalTokens = tokensFor(original);
    const newline = source.includes('\r\n') ? '\r\n' : '\n';
    const dialogueText = line => quote((line.localization ? '{=' + line.localization + '}' : '') + line.text);
    const originals = new Map();
    const bySlot = new Map();
    for (const line of original.lines) {
      if (!bySlot.has(line.slot)) bySlot.set(line.slot, []);
      const items = bySlot.get(line.slot);
      originals.set(line.id, { line, raw: parsed.slots[line.slot].lines[items.length] });
      items.push(line);
    }

    function expressionText(line, raw) {
      if (raw?.computedText) {
        if (line.text !== raw.text || line.localization !== raw.localization) throw new Error('El texto calculado se edita en su expresión C# de origen.');
        return raw.originalText ?? raw.text;
      }
      if (!raw?.textRange) return dialogueText(line);
      const { textRange, textOuter } = raw;
      return source.slice(textOuter.start, textRange.start) + dialogueText(line) + source.slice(textRange.end, textOuter.end);
    }

    function serialize(slot, lines, states, indent) {
      if (slot.kind === 'flow') {
        const calls = lines.map(line => {
          const raw = originals.get(line.id)?.raw;
          const options = [expressionText(line, raw), 'inputToken: ' + quote(states.get(line.source)), 'outputToken: ' + quote(states.get(line.destination))];
          if (line.speakerCallback && line.speaker === 'npc') options.push('speakerDelegate: ' + line.speakerCallback);
          if (line.listener) options.push('listenerDelegate: ' + line.listener);
          let call = (line.speaker === 'player' ? '.PlayerLine(' : '.NpcLine(') + options.join(', ') + ')';
          if (line.condition) call += '.Condition(' + line.condition + ')';
          if (line.clickable) call += '.ClickableCondition(' + line.clickable + ')';
          if (line.consequence) call += '.Consequence(' + line.consequence + ')';
          return call;
        });
        return [slot.creation, ...calls].join(newline + indent);
      }
      const calls = lines.map(line => {
        const raw = originals.get(line.id)?.raw;
        const from = states.get(line.source);
        const to = states.get(line.destination);
        if (slot.template && (!raw || raw.from !== from || raw.to !== to || raw.key !== line.key || raw.speaker !== line.speaker)) {
          throw new Error('La línea parametrizada «' + line.key + '» usa rutas calculadas en C#. Edita su texto o conserva sus conexiones originales.');
        }
        const repeat = raw?.repeat && line.speaker === 'player';
        const call = repeat ? slot.method : (line.speaker === 'player' ? 'AddPlayerLine' : 'AddDialogLine');
        const same = (name, value, before) => value === before && slot.argumentCode[name] ? slot.argumentCode[name] : quote(value);
        const args = [same('id', line.key, raw?.key), same('inputToken', from, raw?.from),
          same('outputToken', to, raw?.to), expressionText(line, raw)];
        if (repeat) args.push(...slot.repeatArgs);
        args.push(line.condition || 'null', line.consequence || 'null');
        const priority = line.priority === slot.lines[0].priority ? slot.priorityCode : String(Number(line.priority));
        if (priority) args.push('priority: ' + priority);
        if (line.clickable) args.push('clickableConditionDelegate: ' + line.clickable);
        if (line.persuasion && line.speaker === 'player' && !repeat) args.push('persuasionOptionDelegate: ' + line.persuasion);
        return slot.receiver + '.' + call + '(' + args.join(', ') + ')';
      });
      // A block keeps additions in the same scope even after an unbraced if or loop.
      if (calls.length > 1) return '{' + newline + indent + calls.join(';' + newline + indent) + ';' + newline + indent.slice(4) + '}';
      return calls[0] ?? '';
    }

    const edits = [];
    function replace(start, end, value) {
      edits.push({ start, end, value });
    }
    function localCall(slot, line) {
      const writer = slot.writers?.find(candidate => candidate.speaker === line.speaker);
      const from = tokens.get(line.source);
      const to = tokens.get(line.destination);
      if (!writer || from === undefined || to === undefined || line.priority !== writer.priority
        || !line.key.startsWith(writer.prefix) || !line.key.endsWith(writer.suffix)
        || line.key.length <= writer.prefix.length + writer.suffix.length || line.repeat || line.persuasion || line.listener || line.speakerCallback) {
        throw new Error('La línea «' + line.key + '» necesita un registro compatible con «' + slot.origin + '».');
      }
      const id = line.key.slice(writer.prefix.length, line.key.length - writer.suffix.length);
      const values = [`${writer.id}: ${quote(id)}`, `${writer.from}: ${quote(from)}`, `${writer.to}: ${quote(to)}`, `${writer.text}: ${dialogueText(line)}`];
      if (writer.receiver) values.unshift(`${writer.receiver}: ${slot.forwardedReceiver}`);
      for (const property of ['condition', 'consequence', 'clickable']) {
        const name = writer.callbacks[property];
        if (name) values.push(`${name}: ${line[property] || 'null'}`);
        else if (line[property]) throw new Error('La función «' + writer.name + '» no admite ese delegado.');
      }
      return `${writer.name}(${values.join(', ')});`;
    }
    for (const [index, slot] of parsed.slots.entries()) {
      const offset = Math.max(source.lastIndexOf('\r', slot.start - 1), source.lastIndexOf('\n', slot.start - 1)) + 1;
      const indent = source.slice(offset, slot.start).match(/^\s*/)[0] + '    ';
      const lines = project.lines.filter(line => line.slot === index);
      const originalLines = bySlot.get(index) ?? [];
      if (slot.kind === 'forwarded' || slot.kind === 'issue-text') {
        const line = slot.kind === 'forwarded' ? lines.find(item => item.id === slot.originalId) : lines[0];
        if (slot.kind === 'forwarded' && slot.statementEnd) {
          const additions = lines.filter(item => item !== line).map(item => localCall(slot, item));
          const indentation = indent.slice(0, -4);
          const addedCode = additions.join(newline + indentation);
          if (!line) {
            replace(slot.start, slot.statementEnd, addedCode);
            continue;
          }
          if (additions.length) {
            const trailing = /^[\t ]*(?:\/\/[^\r\n]*)?(?:\r\n|\r|\n)/.exec(source.slice(slot.statementEnd));
            const position = slot.statementEnd + (trailing?.[0].length ?? 0);
            const text = trailing ? indentation + addedCode + newline : newline + indentation + addedCode;
            replace(position, position, text);
          }
        } else if (lines.length !== 1 || !line) {
          throw new Error('«' + slot.origin + '» debe conservar su registro original.');
        }
        const [raw] = slot.lines;
        const properties = ['key', 'speaker', 'condition', 'consequence', 'priority', 'clickable', 'persuasion'];
        if (tokens.get(line.source) !== raw.from
          || properties.some(key => (line[key] ?? '') !== (raw[key] ?? ''))) {
          throw new Error('«' + slot.origin + '» debe conservar su registro original.');
        }
        const edits = [];
        const destination = tokens.get(line.destination);
        if (destination !== raw.to) {
          if (!slot.destinationRange || destination === undefined) throw new Error('La llamada a «' + slot.origin + '» necesita un destino compatible.');
          edits.push({ ...slot.destinationRange, value: quote(destination) });
        }
        if (line.text !== raw.text || line.localization !== raw.localization) {
          if (!raw.textRange) throw new Error('El texto calculado se edita en su expresión C# de origen.');
          edits.push({ ...raw.textRange, value: dialogueText(line) });
        }
        for (const edit of edits.sort((a, b) => a.start - b.start)) replace(edit.start, edit.end, edit.value);
        continue;
      }
      const actual = serialize(slot, lines, tokens, indent);
      const before = serialize(slot, originalLines, originalTokens, indent);
      if (actual === before) continue;
      const withOriginalText = lines.length === originalLines.length && serialize(slot, lines.map((line, i) => ({
        ...line, text: originalLines[i].text, localization: originalLines[i].localization,
      })), tokens, indent) === before;
      if (withOriginalText) {
        for (const [i, line] of lines.entries()) {
          const raw = slot.lines[i];
          if (raw.textRange && (line.text !== raw.text || line.localization !== raw.localization)) {
            replace(raw.textRange.start, raw.textRange.end, dialogueText(line));
          }
        }
      } else {
        const end = slot.kind === 'flat' && lines.length > 1 ? slot.statementEnd : slot.end;
        replace(slot.start, end, actual);
      }
    }
    return edits;
  }

  function applyEdits(source, edits) {
    let cursor = 0;
    let output = '';
    for (const { start, end, value } of edits.toSorted((a, b) => a.start - b.start)) {
      if (start < cursor || end < start || end > source.length) throw new Error('Dos cambios afectan al mismo fragmento de C#.');
      output += source.slice(cursor, start) + value;
      cursor = end;
    }
    return output + source.slice(cursor);
  }

  function exportFile(project, quote, extraEdits = []) {
    return applyEdits(project.csharp.source, [...fileEdits(project, quote), ...extraEdits]);
  }

  return { importFile, partialWorkspace, exportFile, fileEdits, applyEdits, registrations, expressionIsBalanced, localizationIndex, localizationReferences,
    syntax: { lex, ranges, args, readCode, expressionEnd, textReference, methodAt, sourceSymbols } };
})();
