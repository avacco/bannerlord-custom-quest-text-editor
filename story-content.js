'use strict';

const StoryContent = (() => {
  const { lex, ranges, args, readCode, expressionEnd, textReference, methodAt, sourceSymbols } = CSharpDialogue.syntax;
  const cache = new WeakMap();
  const questCalls = new Map([
    ['AddLog', ['Diario', ['text', 'hideInformation']]],
    ['AddDiscreteLog', ['Objetivo', ['text', 'taskName', 'currentProgress', 'targetProgress', 'shortText', 'hideInformation']]],
    ['AddTwoWayContinuousLog', ['Objetivo', ['text', 'taskName', 'currentProgress', 'range', 'hideInformation']]],
    ['CompleteQuestWithFail', ['Fallo', ['cancelLog']]],
    ['CompleteQuestWithCancel', ['Cancelación', ['cancelLog']]],
    ['CompleteQuestWithTimeOut', ['Plazo vencido', ['timeOutLog']]],
    ['CompleteQuestWithBetrayal', ['Traición', ['betrayLog']]],
  ]);
  const questProperties = new Map([['Title', 'Título'], ['Description', 'Descripción'], ['AcceptedLog', 'Diario inicial'],
    ['SucceededLog', 'Diario de éxito'], ['TimedOutLog', 'Plazo vencido'], ['ProgressLogLabel', 'Nombre del objetivo']]);
  const popupParams = ['titleText', 'text', 'isAffirmativeOptionShown', 'isNegativeOptionShown', 'affirmativeText', 'negativeText', 'affirmativeAction', 'negativeAction'];
  const interactionParams = new Map([
    ['RegisterInteractionPrompt', ['topic', 'text']],
    ['RegisterTopic', ['starter', 'topic', 'id', 'label', 'opening', 'choices', 'prompt', 'activity']],
  ]);
  const startParams = ['goalValue', 'successValue', 'failValue', 'criticalSuccessValue', 'criticalFailValue', 'initialProgress', 'difficulty'];
  const optionParams = ['skill', 'trait', 'traitEffect', 'argumentStrength', 'givesCriticalSuccess', 'line', 'traitCorrelation',
    'canBlockOtherOption', 'canMoveToTheNextReservation', 'isInitiallyBlocked'];
  const mayContain = source => /\b(?:ShowInquiry|RegisterInteractionPrompt|RegisterTopic|StartPersuasion|PersuasionTask|PersuasionOptionArgs|QuestBase|\w+Quest(?:Base)?|AddLog|AddDiscreteLog)\b/.test(source);

  function scan(file, members) {
    if (!mayContain(file.source)) return { types: [], popups: [], interactionPrompts: [], starts: [], tasks: [] };
    if (cache.has(file)) return cache.get(file);
    const { source } = file;
    const tokens = lex(source);
    const symbols = sourceSymbols(tokens);
    const types = new Map();
    const popups = [];
    const interactionPrompts = [];
    const starts = [];
    const tasks = [];
    const lineAt = index => source.slice(0, tokens[index].start).split(/\r\n|\r|\n/).length;
    function ownerAt(index) {
      for (let scope = tokens[index]?.enclosing; scope !== undefined; scope = tokens[scope].enclosing) {
        if (types.has(scope)) return types.get(scope);
      }
      return null;
    }
    const code = range => readCode(source, tokens, range);
    function text(label, range) {
      if (!range || !code(range)) return null;
      const reference = textReference(tokens, range, symbols.definitionAt);
      if (reference && !reference.id && !reference.fallback && !reference.member && !reference.condition) return null;
      return { label, reference, expression: code(range), file, line: lineAt(range[0]), owner: ownerAt(range[0])?.qualified };
    }

    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i].value !== 'class' || !/^\w+$/.test(tokens[i + 1]?.value ?? '')) continue;
      let body = i + 2;
      let parent;
      for (; body < tokens.length && !['{', ';', '}'].includes(tokens[body].value); body++) {
        if (tokens[body].value === ':' && !parent) {
          parent = tokens[++body]?.value;
          while (tokens[body + 1]?.value === '.' && tokens[body + 2]) {
            body += 2;
            parent = tokens[body].value;
          }
        }
        if (tokens[body]?.pair > body) body = tokens[body].pair;
      }
      if (tokens[body]?.value !== '{' || tokens[body].pair < body) continue;
      const name = tokens[i + 1].value;
      const owner = ownerAt(i);
      const qualified = owner ? owner.qualified + '.' + name : name;
      const fields = [];
      for (const member of members) {
        if (member.owner !== qualified || member.arity !== null) continue;
        const label = questProperties.get(member.name)
          ?? (member.isOverride && /Log$/.test(member.name) ? member.name : null);
        if (label) fields.push({ label, reference: member.reference, file, line: lineAt(i), owner: qualified });
      }
      types.set(body, { name, parent, qualified, fields, file, line: lineAt(i), abstract: tokens.slice(Math.max(0, i - 3), i).some(token => token.value === 'abstract') });
    }

    for (let i = 1; i < tokens.length; i++) {
      const method = tokens[i].value;
      const open = tokens[i + 1];
      if (open?.value !== '(' || open.pair <= i + 1) continue;
      try {
        if (questCalls.has(method) && [';', ')', ','].includes(tokens[open.pair + 1]?.value)) {
          const owner = ownerAt(i);
          if (!owner) continue;
          const [label, params] = questCalls.get(method);
          const values = args(tokens, i + 1, params);
          for (const [caption, parameter] of [[label, params[0]], ['Nombre del objetivo', 'taskName'], ['Texto breve del objetivo', 'shortText']]) {
            const field = text(caption, values.get(parameter));
            if (field) owner.fields.push(field);
          }
        } else if (method === 'InquiryData' && tokens[i - 1].value === 'new' && tokens[i - 3]?.value === 'ShowInquiry') {
          const values = args(tokens, i + 1, popupParams);
          const layout = [['Título', 'titleText'], ['Texto de la ventana', 'text'], ['Botón principal', 'affirmativeText'], ['Botón secundario', 'negativeText']];
          const fields = layout.map(([label, key]) => {
            const range = values.get(key);
            const field = text(label, range);
            const span = field?.reference?.textRange;
            if (span && span.start === tokens[range[0]].start && span.end === tokens[range[1] - 1].end) field.wrapForLocalization = true;
            return field;
          }).filter(Boolean);
          const wrapper = methodAt(tokens, i);
          const owner = ownerAt(i);
          const params = wrapper ? ranges(tokens, wrapper.open + 1, tokens[wrapper.open].pair).map(([first, stop]) => {
            const parameter = tokens.slice(first, stop).findIndex(token => token.value === '=');
            return tokens[(parameter >= 0 ? first + parameter : stop) - 1].value;
          }) : [];
          const calls = fields.some(field => params.includes(field.reference?.member))
            ? (symbols.callSites.get(wrapper.name) ?? []).filter(call => ownerAt(call) === owner && methodAt(tokens, call)?.body !== wrapper.body) : [];
          if (!calls.length) popups.push({ name: wrapper?.name ?? 'Ventana', owner: owner?.qualified, fields, file, line: lineAt(i) });
          for (const call of calls) {
            const supplied = args(tokens, call + 1, params);
            const resolved = fields.map(field => params.includes(field.reference?.member)
              ? text(field.label, supplied.get(field.reference.member)) ?? field : field);
            popups.push({ name: wrapper.name, owner: owner?.qualified, fields: resolved, file, line: lineAt(call) });
          }
        } else if (interactionParams.has(method) && tokens[open.pair + 1]?.value === ';') {
          const owner = ownerAt(i)?.qualified;
          if (owner !== 'YsmayChapterOne') continue;
          const values = args(tokens, i + 1, interactionParams.get(method));
          const topicRange = values.get('topic');
          const topic = topicRange && tokens.slice(...topicRange).map(token => token.value).join('');
          if (!/^Topic\.\w+$/.test(topic ?? '')) continue;
          const narration = text('Texto de la ventana', values.get('prompt') ?? values.get('text'));
          if (narration) interactionPrompts.push({ name: topic, topic, owner, fields: [narration], file, line: lineAt(i) });
        } else if (method === 'StartPersuasion' && tokens[i - 1].value === '.' && tokens[open.pair + 1]?.value === ';') {
          const owner = ownerAt(i);
          const entry = methodAt(tokens, i);
          const values = args(tokens, i + 1, startParams);
          const settings = Object.fromEntries(startParams.map(key => [key, code(values.get(key))]));
          const dependencies = entry ? tokens.slice(entry.body + 1, tokens[entry.body].pair).filter((token, index, body) => body[index + 1]?.value === '(').map(token => token.value) : [];
          starts.push({ name: entry?.name ?? 'StartPersuasion', owner, settings, dependencies, file, line: lineAt(i) });
        } else if (method === 'PersuasionTask' && tokens[i - 1].value === 'new') {
          const owner = ownerAt(i);
          const builder = methodAt(tokens, i)?.name;
          const fields = [];
          const initializer = open.pair + 1;
          if (tokens[initializer]?.value === '{' && tokens[initializer].pair > initializer) {
            for (const [first, end] of ranges(tokens, initializer + 1, tokens[initializer].pair)) {
              const label = { SpokenLine: 'Pregunta', ImmediateFailLine: 'Fallo inmediato', FinalFailLine: 'Fallo final', TryLaterLine: 'Volver más tarde' }[tokens[first].value];
              if (!label || tokens[first + 1]?.value !== '=') continue;
              const field = text(label, [first + 2, end]);
              if (field) fields.push(field);
            }
          }
          const receiver = tokens[i - 2]?.value === '=' ? tokens[i - 3]?.value : undefined;
          tasks.push({ owner, builder, receiver, fields, options: [], file, line: lineAt(i) });
        } else if (method === 'PersuasionOptionArgs' && tokens[i - 1].value === 'new') {
          const builder = methodAt(tokens, i)?.name;
          const owner = ownerAt(i);
          const receiver = tokens[i - 3]?.value === 'AddOptionToTask' ? tokens[i - 5]?.value : undefined;
          const task = tasks.findLast(item => item.owner === owner && item.builder === builder && (!receiver || item.receiver === receiver));
          if (!task) continue;
          const values = args(tokens, i + 1, optionParams);
          const field = text('Argumento ' + (task.options.length + 1), values.get('line'));
          if (field) task.options.push({ ...field, skill: code(values.get('skill')), trait: code(values.get('trait')),
            strength: code(values.get('argumentStrength')), blocked: code(values.get('isInitiallyBlocked')) === 'true' });
        }
      } catch (error) {
        // Leave a complex registration in C# when its argument layout cannot be read safely.
        if (!(error instanceof Error)) throw error;
      }
    }
    const result = { types: [...types.values()], popups, interactionPrompts, starts, tasks };
    cache.set(file, result);
    return result;
  }

  function collect(files, membersFor) {
    const indexes = files.map(file => scan(file, membersFor(file)));
    const types = indexes.flatMap(index => index.types);
    const questTypes = new Set(['QuestBase']);
    while (true) {
      const size = questTypes.size;
      for (const type of types) if (questTypes.has(type.parent)) questTypes.add(type.name);
      if (size === questTypes.size) break;
    }
    const quests = types.filter(type => questTypes.has(type.name) && type.fields.length && !type.abstract);
    const tasks = indexes.flatMap(index => index.tasks);
    const starts = indexes.flatMap(index => index.starts);
    const persuasion = starts.map(start => {
      const candidates = tasks.filter(task => task.owner && task.owner === start.owner);
      const linked = candidates.filter(task => start.dependencies.includes(task.builder));
      const selected = linked.length ? linked : (candidates.length === 1 ? candidates : []);
      return { ...start, tasks: selected, fields: selected.flatMap(task => [...task.fields, ...task.options]) };
    });
    const popups = indexes.flatMap(index => index.popups);
    const interactionPrompts = indexes.flatMap(index => index.interactionPrompts);
    const sharedPrompt = popups.find(popup => popup.owner === 'YsmayInteractionPrompt' && popup.name === 'Show');
    if (interactionPrompts.length && sharedPrompt) {
      const buttons = sharedPrompt.fields.filter(field => field.label.startsWith('Botón'));
      popups.splice(popups.indexOf(sharedPrompt), 1);
      for (const prompt of interactionPrompts) popups.push({ ...prompt, fields: [...prompt.fields, ...buttons] });
    } else {
      popups.push(...interactionPrompts);
    }
    return { popups, quests, persuasion };
  }

  function isRelevant(file, members) {
    const { types, popups, interactionPrompts, starts, tasks } = scan(file, members);
    return popups.length > 0 || interactionPrompts.length > 0 || starts.length > 0 || tasks.length > 0
      || types.some(type => /Quest(?:Base)?$/.test(type.parent ?? '') || (type.parent && type.fields.length));
  }

  function currentText(file, reference) {
    const edit = reference.textRange && file.storyEdits?.find(item => item.start === reference.textRange.start);
    if (!edit) return reference;
    const localization = edit.localization ?? reference.localization ?? '';
    return { ...reference, localization, id: localization === '!' ? '' : localization, fallback: edit.text };
  }

  function updateText(file, reference, text, localization = currentText(file, reference).localization ?? '', wrap) {
    const { start, end } = reference.textRange;
    const edits = (file.storyEdits ?? []).filter(edit => edit.start !== start);
    const wrapTextObject = wrap ?? file.storyEdits?.find(edit => edit.start === start)?.wrapTextObject;
    if (reference.fallback !== text || (reference.localization ?? '') !== localization || wrapTextObject) {
      edits.push({ start, end, text, localization, ...(wrapTextObject ? { wrapTextObject } : {}) });
    }
    if (edits.length) file.storyEdits = edits;
    else delete file.storyEdits;
  }

  function editsFor(file, quote) {
    if (file.storyEdits === undefined) return [];
    if (!Array.isArray(file.storyEdits) || file.storyEdits.length > 1000) throw new Error('Los cambios de texto C# no son válidos.');
    const seen = new Set();
    return file.storyEdits.map(edit => {
      const { start, end, text, localization, wrapTextObject } = edit ?? {};
      if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end <= start || end > file.source.length
        || seen.has(start) || typeof text !== 'string' || text.length > 10000
        || (localization !== undefined && (typeof localization !== 'string' || (localization && localization !== '!' && !/^[A-Za-z0-9_.-]{1,180}$/.test(localization))))
        || (wrapTextObject !== undefined && typeof wrapTextObject !== 'boolean')) {
        throw new Error('El cambio de texto C# no es válido.');
      }
      seen.add(start);
      const tokens = lex(file.source.slice(start, end));
      const reference = textReference(tokens, [0, tokens.length]);
      if (reference?.textRange?.start !== 0 || reference.textRange.end !== end - start) throw new Error('El texto C# original ya no coincide.');
      const key = localization ?? reference.localization;
      const literal = quote((key ? '{=' + key + '}' : '') + text);
      const value = wrapTextObject && key && key !== '!' ? `new global::TaleWorlds.Localization.TextObject(${literal}).ToString()` : literal;
      return { start, end, value };
    });
  }

  return { collect, isRelevant, currentText, updateText, editsFor };
})();
