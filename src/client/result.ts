import type { Comparison } from '../domain/aggregate.ts';
import type { QuizContent } from '../domain/content.ts';
import type { RunResult } from '../domain/scoring.ts';
import { el } from './dom.ts';
import { radar } from './radar.ts';

// Ergebnisseite wie in der Quest (AK-3): Rang, Punkte, Netzdiagramm, Bereiche, Abzeichen, Tipps, Hinweis.
function summary(result: RunResult): string {
  const percent = `${result.percent} % der möglichen Punkte`;
  return result.xp === null ? percent : `${result.xp} XP · ${percent} · längste Serie ${result.longestStreak}×`;
}

function meters(result: RunResult) {
  return result.areas.map((area) => {
    const bar = el('i');
    bar.style.width = `${area.percent}%`;
    return el('div', { class: 'row' }, [
      el('b', {}, [el('span', {}, [area.name]), el('span', {}, [`${area.percent} %`])]),
      el('div', { class: 'meter' }, [bar]),
    ]);
  });
}

function badges(result: RunResult) {
  const earned = result.badges.filter((b) => b.earned).length;
  return [
    el('h2', {}, [`Abzeichen: ${earned} von ${result.badges.length}`]),
    el(
      'div',
      { class: 'badges' },
      result.badges.map((b) =>
        el('div', { class: `bd ${b.earned ? 'on' : 'off'}` }, [
          el('b', {}, [b.name]),
          el('small', {}, [b.earned ? 'Verdient' : `Offen: ${b.hint}`]),
        ]),
      ),
    ),
  ];
}

function tips(result: RunResult) {
  return [
    el('h2', {}, ['Deine nächsten Schritte']),
    ...result.tips.map((tip) =>
      el('div', { class: 'tip' }, tip.area ? [el('b', {}, [`${tip.area}:`]), ` ${tip.text}`] : [tip.text]),
    ),
  ];
}

// Vergleich mit dem Durchschnitt (AK-9): gesamt und je Bereich, unter 5 anderen nur der Hinweis.
function comparisonBlock(result: RunResult, comparison: Comparison, scope: 'group' | 'public') {
  const who = scope === 'group' ? 'deiner Gruppe' : 'aller Spielenden';
  const { average } = comparison;
  if (!average) {
    return el('div', { class: 'card compare', attrs: { 'data-compare': '' } }, [
      el('h2', {}, ['Im Vergleich']),
      el('p', {}, [`Noch zu wenige Teilnahmen, um dich mit dem Durchschnitt ${who} zu vergleichen.`]),
    ]);
  }
  return el('div', { class: 'card compare', attrs: { 'data-compare': '' } }, [
    el('h2', {}, ['Im Vergleich']),
    el('p', {}, [`Durchschnitt ${who}: ${average.percent} % · du: ${result.percent} %`]),
    ...average.areas.map((area) => {
      const own = result.areas.find((a) => a.id === area.id)?.percent ?? 0;
      return el('div', { class: 'row' }, [
        el('b', {}, [el('span', {}, [area.name]), el('span', {}, [`du ${own} % · Ø ${area.percent} %`])]),
      ]);
    }),
  ]);
}

interface Extras {
  notice?: string;
  comparison?: Comparison;
  scope?: 'group' | 'public';
}

export function renderResult(
  root: HTMLElement,
  quiz: QuizContent,
  result: RunResult,
  restart: () => void,
  extras: Extras = {},
): void {
  const { notice, comparison, scope = 'public' } = extras;
  const heading = el('div', { class: 'rank', attrs: { tabindex: '-1', 'data-rank': '' } }, [result.rank.name]);
  const again = el('button', { class: 'btn', attrs: { type: 'button' } }, ['Noch einmal spielen']);
  again.addEventListener('click', restart);
  root.replaceChildren(
    ...(notice ? [el('p', { class: 'card notice warn', attrs: { role: 'alert' } }, [notice])] : []),
    el('div', { class: 'card' }, [
      heading,
      el('div', { class: 'xp' }, [summary(result)]),
      el('p', {}, [result.rank.text]),
      radar(result.areas),
      ...meters(result),
    ]),
    ...(comparison ? [comparisonBlock(result, comparison, scope)] : []),
    ...badges(result),
    ...tips(result),
    el('p', { class: 'mut' }, [quiz.disclaimer]),
    again,
  );
  heading.focus();
}
