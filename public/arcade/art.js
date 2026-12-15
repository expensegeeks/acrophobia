// A shared sprite shape gives the four menu characters the same silhouette as the icon.
function arcadeBot(color, pose='') {
  const eyes=pose==='happy'
    ? 'M12 19v-4h1v-1h3v1h1v4h-2v-2h-1v2zm10 0v-4h1v-1h3v1h1v4h-2v-2h-1v2z'
    : 'M13 13h4v7h-4zm10 0h4v7h-4z';
  return `<svg class="bot ${color}" viewBox="0 0 40 41" aria-hidden="true" shape-rendering="crispEdges">
    <g fill="#06112d">
      <path d="M17 0h6v5h-1v1h9v2h3v3h3v12h-4v2h-3v2h-2v5h-3v3H15v-3h-3v-5h-2v-2H7v-2H3V11h3V8h3V6h9V5h-1z"/>
      <path fill="#d6faff" d="M19 4h2v4h-2z"/>
      <path fill="#ff647e" d="M18 1h4v3h-4z"/>
      <path fill="#fffdd5" d="M18 1h2v1h-2z"/>
      <path fill="var(--low)" d="M4 12h32v10H4zM13 24h14v7H13z"/>
      <path fill="var(--mid)" d="M4 12h2v7H4zm30 0h2v7h-2zM15 26h10v4H15z"/>
      <path fill="#07112c" d="M18 27h4v2h-4z"/>
      <path fill="#fff6c1" d="M18 27h2v2h-2z"/>
      <path fill="var(--low)" d="M7 9h3V7h20v2h3v14h-3v2H10v-2H7z"/>
      <path fill="var(--mid)" d="M7 9h3V7h20v2h2v12h-2v2H10v-2H7z"/>
      <path fill="var(--hi)" d="M10 7h19v2H10zM7 9h3v3H9v4H7z"/>
      <path fill="#fff" d="M11 7h6v1h-6zM9 9h2v2H9z"/>
      <path fill="#0a1532" d="M10 13h2v-2h16v2h2v7h-2v2H12v-2h-2z"/>
      <path fill="#263665" d="M12 11h16v1H12zM10 13h2v2h-2z"/>
      <path class="eyes" fill="#88fff2" d="${eyes}"/>
      <path fill="#ff86ac" d="M11 19h2v1h-2zm16 0h2v1h-2z"/>
      <g class="hand"><path d="M2 25h2v-2h6v2h2v6H9v2H2z"/><path fill="var(--low)" d="M3 26h2v-2h4v2h2v4H8v2H3z"/><path fill="var(--mid)" d="M3 26h2v-2h4v5H7v1H3z"/><path fill="var(--hi)" d="M3 26h3v1H3z"/></g>
      <g class="hand right"><path d="M28 25h2v-2h6v2h2v7h-8v-2h-2z"/><path fill="var(--low)" d="M29 26h2v-2h4v2h2v5h-6v-2h-2z"/><path fill="var(--mid)" d="M29 26h2v-2h4v2h1v3h-5v-1h-2z"/><path fill="var(--hi)" d="M31 24h3v1h-3z"/></g>
      <path fill="#536399" d="M16 32h8v1h-8z"/>
      <g class="jet"><path fill="#fc5d76" d="M16 35h8v2h-2v2h-1v2h-2v-2h-1v-2h-2z"/><path fill="#fff6a8" d="M17 35h6v1h-2v2h-2v-2h-2z"/></g>
    </g>
  </svg>`;
}
function arena() {
  return `<span class="arena" aria-hidden="true">
    <i></i><i></i><i></i><i></i><i></i>
    <span class="floating-letters"><b>A</b><b>B</b><b>C</b></span>
    ${arcadeBot('lagoon')}${arcadeBot('sunny','happy')}
  </span>`;
}
