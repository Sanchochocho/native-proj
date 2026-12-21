// How every club member moves and talks. `tempo` is the length of one breath,
// `sway` how far she rocks (degrees), `reactions` what a tap does, in turn.
export const MOTIONS = {
  yui: { tempo: 1050, sway: 1.6, reactions: ['jump', 'spin', 'wiggle'], glyphs: ['fx_note', 'fx_star', 'fx_heart'], colors: ['#F2A65A', '#FFD166', '#E7719B'] },
  mio: { tempo: 1450, sway: 0.9, reactions: ['shy', 'nod', 'jump'], glyphs: ['fx_note', 'fx_heart', 'fx_notes'], colors: ['#7FA0DD', '#B79CFF', '#E7A5C0'] },
  ritsu: { tempo: 850, sway: 2, reactions: ['drum', 'jump', 'spin'], glyphs: ['fx_star', 'fx_sparkle', 'fx_note'], colors: ['#F2C14E', '#FF8A5B', '#FFE9B0'] },
  tsumugi: { tempo: 1500, sway: 1.3, reactions: ['sway', 'nod', 'jump'], glyphs: ['fx_heart', 'fx_heart', 'fx_flower'], colors: ['#E7719B', '#F5B7C8', '#F2CF7E'] },
  azusa: { tempo: 1200, sway: 1.2, reactions: ['nod', 'wiggle', 'jump'], glyphs: ['fx_notes', 'fx_note', 'fx_star'], colors: ['#C96D9B', '#A88AE0', '#FF8FA3'] },
};
export const motionOf = (memberId) => MOTIONS[memberId] || MOTIONS.yui;
export const reactionFor = (memberId, index) => {
  const { reactions } = motionOf(memberId);
  return reactions[Math.abs(index) % reactions.length];
};

export const DIALOGUES = {
  yui: ['Давай сегодня сыграем что-нибудь весёлое!', 'После репетиции устроим чаепитие?', 'Я готова! Только где моя гитара?', 'Хи-хи, щекотно!', 'Ещё одну песню — и за тортиком!'],
  mio: ['Нужно немного потренироваться. Всё получится.', 'Не забывай делать перерывы между занятиями.', 'Я подобрала для нас новую партию.', 'Ой! Не пугай меня так…', 'С тобой репетировать спокойнее.'],
  ritsu: ['Эй! Кто готов к громкой репетиции?', 'Сегодня будет отличный день!', 'Я придумала новое испытание!', 'Раз, два, три — погнали!', 'Громче! Ещё громче!'],
  tsumugi: ['Я принесла чай и сладости!', 'Как насчёт немного отдохнуть вместе?', 'В клубе сегодня так уютно!', 'Мне так весело со всеми вами!', 'Какой чай тебе налить?'],
  azusa: ['Главное — заниматься регулярно.', 'Давайте сыграем ещё один раз!', 'Я подготовила упражнение для гитары.', 'Н-ня… то есть, давай репетировать!', 'Сегодня без долгих чаепитий, хорошо?'],
};
// A random line that differs from the one on screen.
export function pickLine(memberId, current, random = Math.random) {
  const lines = (DIALOGUES[memberId] || DIALOGUES.yui).filter((line) => line !== current);
  return lines[Math.floor(random() * lines.length) % lines.length];
}

export const INSTRUMENT_ICONS = { yui: 'guitar', mio: 'bass', ritsu: 'drum', tsumugi: 'keys', azusa: 'guitar' };
export const INSTRUMENT_SOUNDS = { yui: 'guitar', mio: 'bass', ritsu: 'drums', tsumugi: 'keys', azusa: 'guitar' };
