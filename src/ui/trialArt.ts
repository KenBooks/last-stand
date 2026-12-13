// Moonleap’s crescent and arrow for the ranger’s Trial reward.
// A square source for the bar, with the subject kept inside the round seal on the cards.
function seal(light: string, middle: string, deep: string, drawing: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="384" height="384" viewBox="0 0 100 100">
    <defs>
      <radialGradient id="sky" cx=".48" cy=".42" r=".58">
        <stop stop-color="${middle}"/><stop offset=".62" stop-color="${deep}"/><stop offset="1" stop-color="#070619"/>
      </radialGradient>
      <linearGradient id="rim" x2=".3" y2="1">
        <stop stop-color="#fffce7"/><stop offset=".45" stop-color="${light}"/><stop offset="1" stop-color="${middle}"/>
      </linearGradient>
    </defs>
    <path fill="url(#sky)" d="M0 0h100v100H0z"/>
    <g fill="${light}">
      <path d="M14 42l2 5 4 1-4 1-2 4-1-4-4-1 4-1zm58-30 1 4 4 1-4 1-1 4-1-4-4-1 4-1z"/>
      <circle cx="82" cy="65" r="1.6"/><circle cx="34" cy="14" r="1"/><circle cx="26" cy="74" r="1.4"/>
    </g>${drawing}</svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}

export const TRIAL_ART = {
  moonleap: seal('#95faff', '#287bdf', '#251763', `
    <path fill="url(#rim)" d="M56 9A40 40 0 1 0 91 57Q65 88 37 60T56 9"/>
    <path fill="#f0ffff" d="M39 17Q12 42 33 68 8 47 39 17M17 87Q35 54 71 31 37 58 17 87"/>
    <g transform="rotate(-44 50 50)">
      <path fill="url(#rim)" stroke="#102654" stroke-width="1.7" d="M9 55l14-8h37L49 38l48 12-48 13 11-10H26z"/>
      <path fill="#fff" d="M29 50h62L58 43l8 7z"/>
      <path fill="#78ceff" d="M9 42h18l10 5H20zm0 16h18l10-5H20z"/>
    </g>
    <path d="M41 23q47 2 30 50M61 20q31 21 12 50" stroke="#c4ffff" stroke-width="1.4" fill="none"/>`),
};
