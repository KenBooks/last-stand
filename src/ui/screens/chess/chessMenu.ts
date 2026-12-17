// The table has two setup pages. Only actions have a chevron. Once play
// begins the four seats form a scoreboard, with the turn marked by a pennant.
const drawings = {
  duel: '<path fill="#d6ba89" d="M9 35h24v3H9zm3-5h18l2 4H10zM27 6c6 5 7 13 3 23H15c0-6 5-7 7-13l-9 6-6-4 6-8 4-2 1-6 4 4 3-4z"/><path fill="none" stroke="#54341c" stroke-width="1.6" d="M24 8q8 6 2 18M15 13l3-1M10 17l2 1"/>',
  friends: '<g stroke="#c8b598" stroke-width="2.4" fill="none"><circle cx="15" cy="14" r="6"/><path d="M4 33v-4q0-7 11-7t11 7v4M25 10a5 5 0 0 1 0 10m3 3q8 0 8 7v3"/></g>',
  teams: '<path fill="#7c9e90" d="M6 9l10-4 10 4v9q0 10-10 15Q6 28 6 18Z"/><path stroke="#292c31" stroke-width="2" fill="#88a4bd" d="M16 14l10-4 10 4v9q0 9-10 14-10-5-10-14Z"/><path fill="#e1d7c2" d="M26 16l4 7-4 7-4-7z"/>',
  solo: '<path fill="#c6a16e" d="M5 8l9 4 6-8 6 8 9-4-4 19H9zm5 21h20v4H10z"/><path fill="#572919" d="M20 14l4 6-4 5-4-5z"/>',
};
export function menuAction(button: HTMLElement, art: keyof typeof drawings) {
  button.classList.add('ch-action');
  const copy = document.createElement('span');
  copy.className = 'ch-copy';
  copy.append(...button.childNodes);
  button.append(copy);
  button.insertAdjacentHTML('afterbegin', '<svg width="40" height="40" viewBox="0 0 40 40">' + drawings[art] + '</svg>');
  if (!button.hasAttribute('disabled')) button.insertAdjacentHTML('beforeend',
    '<svg class="ch-arrow" width="12" height="20" viewBox="0 0 12 20"><path fill="none" stroke="#c2ac87" stroke-width="2" d="M2 3l7 7-7 7"/></svg>');
  return button;
}

export function seatRow(colour: string, name: string, player: string, state: string, active: boolean) {
  const row = document.createElement('div');
  row.className = 'ch-seat' + (active ? ' ch-active' : '');
  row.style.setProperty('--rc', colour);
  row.innerHTML = `<svg width="22" height="24" viewBox="0 0 22 24">
    <path fill="${colour}" d="M11 1a5 5 0 0 1 3 9h2v2h-2q0 4 4 7H4q4-3 4-7H6v-2h2a5 5 0 0 1 3-9M3 20h16v3H3Z"/>
    </svg><span class="ch-army"></span><span class="ch-person"></span><span class="ch-badge"></span>`;
  row.querySelector('.ch-army')!.textContent = name;
  row.querySelector('.ch-person')!.textContent = player;
  row.querySelector('.ch-badge')!.textContent = state;
  return row;
}
