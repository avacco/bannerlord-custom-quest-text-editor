'use strict';

const BannerlordAnimation = (() => {
  // Same catalog filters as CompanionStory's YsmayAnimationDebug in this installation.
  const postures = {
    aggressive: 'Agresiva, se inclina hacia delante', aggressive2: 'Agresiva, variante 2',
    closed: 'Cerrada', closed2: 'Cerrada, variante 2',
    confident: 'Segura', confident2: 'Segura, variante 2', confident3: 'Segura, variante 3',
    demure: 'Recatada, manos detrás', demure2: 'Recatada, manos delante',
    hip: 'Mano en la cadera', hip2: 'Mano en la cadera, variante 2',
    naval: 'Naval', nervous: 'Nerviosa', nervous2: 'Nerviosa, variante 2',
    normal: 'Neutral', normal2: 'Neutral, variante 2',
    warrior: 'Guerrera', warrior2: 'Guerrera, variante 2', weary: 'Cansada', weary2: 'Cansada, variante 2',
  };
  // Each of these standing postures supplies all six reaction IDs in conversation_animations.xml.
  const gestures = {
    positive: 'Positivo', very_positive: 'Muy positivo', unsure: 'Inseguro',
    negative: 'Negativo', very_negative: 'Muy negativo', trivial: 'Casual',
  };
  const faces = {
    convo_aggressive: 'Agresividad',
    convo_angry: 'Enfado',
    convo_angry_voice: 'Enfado al hablar',
    convo_annoyed: 'Fastidio',
    convo_approving: 'Aprobación',
    convo_astonished: 'Asombro',
    convo_bared_teeth: 'Dientes a la vista',
    convo_beaten: 'Derrota',
    convo_bemused: 'Perplejidad',
    convo_bored: 'Aburrimiento',
    convo_bored2: 'Aburrimiento, variante 2',
    convo_calm_friendly: 'Calma amistosa',
    convo_confused_annoyed: 'Confusión con fastidio',
    convo_confused_normal: 'Confusión',
    convo_confused_voice: 'Confusión al hablar',
    convo_contemptuous: 'Desprecio',
    convo_delighted: 'Deleite',
    convo_disbelief: 'Incredulidad',
    convo_disgusted: 'Asco',
    convo_dismayed: 'Consternación',
    convo_empathic_voice: 'Empatía al hablar',
    convo_evil_smile: 'Sonrisa maliciosa',
    convo_excited: 'Entusiasmo',
    convo_focused_happy: 'Alegría atenta',
    convo_focused_voice: 'Concentración al hablar',
    convo_furious: 'Furia',
    convo_grateful: 'Gratitud',
    convo_grave: 'Gravedad',
    convo_happy: 'Alegría',
    convo_huge_smile: 'Sonrisa amplia',
    convo_innocent_smile: 'Sonrisa inocente',
    convo_insulted: 'Ofensa',
    convo_irritable: 'Irritación',
    convo_merry: 'Jovialidad',
    convo_mocking_aristocratic: 'Burla altiva',
    convo_mocking_revenge: 'Burla vengativa',
    convo_mocking_teasing: 'Burla juguetona',
    convo_nervous: 'Nerviosismo',
    convo_nervous2: 'Nerviosismo, variante 2',
    convo_nonchalant: 'Despreocupación',
    convo_normal: 'Neutral de conversación',
    convo_pondering: 'Reflexión',
    convo_predatory: 'Mirada depredadora',
    convo_relaxed_happy: 'Alegría relajada',
    convo_shocked: 'Sobresalto',
    convo_snide_voice: 'Sarcasmo al hablar',
    convo_stern: 'Severidad',
    convo_thinking: 'Pensativo',
    convo_uncomfortable: 'Incomodidad',
    convo_uncomfortable_voice: 'Incomodidad al hablar',
    convo_undecided_closed: 'Indecisión, variante cerrada',
    convo_undecided_open: 'Indecisión, variante abierta',
    convo_very_stern: 'Mucha severidad',
    convo_worried: 'Preocupación',
    happy: 'Felicidad',
    idle_angry: 'Enfado en reposo',
    idle_bandit: 'Expresión de bandido',
    idle_cheering1: 'Celebración, variante 1',
    idle_cheering2: 'Celebración, variante 2',
    idle_cheering3: 'Celebración, variante 3',
    idle_concentration: 'Concentración',
    idle_condescend: 'Condescendencia',
    idle_despise: 'Desdén',
    idle_displeased: 'Desagrado',
    idle_drunk: 'Ebriedad',
    idle_epicwin: 'Gran victoria',
    idle_flirty: 'Coqueteo',
    idle_furious: 'Furia en reposo',
    idle_guard: 'Expresión de guardia',
    idle_insulted: 'Ofensa en reposo',
    idle_lookaround: 'Mira alrededor',
    idle_nervous: 'Nerviosismo en reposo',
    idle_noble: 'Expresión de noble',
    idle_normal: 'Neutral en reposo',
    idle_old: 'Expresión de anciano',
    idle_pleased: 'Satisfacción',
    idle_repulsed: 'Repulsión',
    idle_scared: 'Miedo',
    idle_sick: 'Malestar',
    idle_sleep: 'Sueño',
    idle_survive: 'Supervivencia',
    idle_terrified: 'Terror',
    idle_tired: 'Cansancio',
  };
  const types = {
    ib: { label: 'Postura corporal', choices: postures },
    rb: { label: 'Gesto corporal puntual', choices: gestures },
    if: { label: 'Expresión facial en bucle', choices: faces },
    rf: { label: 'Reacción facial puntual', choices: faces },
  };
  const blockPattern = /\[([^\[\]]*)\]/g;
  const tagPattern = /^(\s*(ib|rb|if|rf)\s*:\s*)(.*?)(\s*)$/s;

  function tags(text) {
    const tags = [];
    for (const match of text.matchAll(blockPattern)) {
      const parts = match[1].split(',');
      for (const [index, part] of parts.entries()) {
        const tag = tagPattern.exec(part);
        if (tag) tags.push({ type: tag[2], value: tag[3].replaceAll(' ', ''), start: match.index,
          end: match.index + match[0].length, parts, index });
      }
    }
    return tags;
  }

  function bracket(parts) {
    return parts.some(part => part.trim()) ? '[' + parts.join(',') + ']' : '';
  }

  function replace(text, tag, value) {
    const parts = [...tag.parts];
    if (value === undefined) parts.splice(tag.index, 1);
    else parts[tag.index] = parts[tag.index].replace(tagPattern, (_, prefix, type, old, space) => prefix + value + space);
    return text.slice(0, tag.start) + bracket(parts) + text.slice(tag.end);
  }

  function strip(text) {
    return text.replace(blockPattern, (block, inner) => {
      const parts = inner.split(',');
      const kept = parts.filter(part => !tagPattern.test(part));
      return kept.length === parts.length ? block : bracket(kept);
    });
  }

  return { types, tags, replace, strip };
})();
