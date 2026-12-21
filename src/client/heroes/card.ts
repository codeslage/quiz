import type { HeroCard } from '../../domain/heroes/card.ts';
import { el } from '../dom.ts';
import { roleNames } from './role-names.ts';

function details(label: string, value: string) {
  return el('div', {}, [el('dt', {}, [label]), el('dd', {}, [value])]);
}

function profileContent(profile: HeroCard['profile']) {
  if (profile.kind === 'open') {
    return [
      el('h3', {}, ['Noch nicht genug Hinweise']),
      el('p', {}, ['Welche Idee möchtest du weiterverfolgen? Hier findest du deine Interessen und passende Angebote.']),
      ...profile.interests.map(({ role, interest, offer }) =>
        el('article', { class: 'hc-entry', attrs: { 'data-interest': role } }, [
          el('h4', {}, [roleNames[role]]),
          el('p', { class: 'hc-label' }, ['Interesse · ', interest]),
          el('p', {}, [offer]),
        ]),
      ),
    ];
  }
  return profile.roles.map(({ role, competence, experience, interest, nextStep }) =>
    el('article', { class: 'hc-entry', attrs: { 'data-role': role } }, [
      el('h3', {}, [competence === 'bestätigt' ? roleNames[role] : 'Rising · ' + roleNames[role]]),
      el('dl', {}, [
        details('Kompetenz', competence),
        details('Erfahrung', experience),
        details('Interesse', interest),
      ]),
      el('h4', {}, ['Nächster Schritt']),
      el('p', {}, [nextStep]),
    ]),
  );
}

export function renderCard(card: HeroCard) {
  const heading = el('h2', { attrs: { tabindex: '-1' } }, ['Deine Hero Card']);
  const print = el('button', { class: 'hp-btn hp-ghost', attrs: { type: 'button' } }, ['Hero Card drucken']);
  print.addEventListener('click', () => window.print());
  const section = el('section', { class: 'hp-task hp-in hc', attrs: { 'data-hero-card': '' } }, [
    heading,
    el('p', { class: 'hp-mut' }, [card.notice]),
    ...profileContent(card.profile),
    el('p', { class: 'hp-mut' }, ['Inhaltsstand ', card.contentVersion, ' · Regelwerk ', card.rulesetVersion]),
    print,
  ]);
  return { section, heading };
}
