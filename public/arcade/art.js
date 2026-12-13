const scene = document.querySelector('#scene');
function skyline() {
  const width = Math.ceil(scene.clientWidth / 3);
  const height = Math.ceil(scene.clientHeight / 3);
  scene.width = width;
  scene.height = height;
  const ctx = scene.getContext('2d');
  let seed = 97;
  function random() {
    seed = seed * 16807 % 2147483647;
    return seed / 2147483647;
  }

  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#101943');
  sky.addColorStop(.37, '#303e9c');
  sky.addColorStop(.68, '#8542b8');
  sky.addColorStop(.85, '#fa628e');
  sky.addColorStop(1, '#ffad71');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  for (let i = 0; i < width * height / 150; i++) {
    const x = Math.floor(random() * width);
    const y = Math.floor(random() * height * .7);
    ctx.fillStyle = ['#5875d3', '#96cfff', '#fff1c9'][i % 3];
    ctx.fillRect(x, y, 1, 1);
    if (i % 19 === 0) {
      ctx.fillRect(x - 1, y, 3, 1);
      ctx.fillRect(x, y - 1, 1, 3);
    }
  }

  // Horizontal scan lines keep the sun on the same pixel grid as the buildings.
  if (width > 260 && height > 48) {
    const radius = Math.floor(height * .245);
    const centerX = Math.floor(width * .855);
    const centerY = Math.floor(height * .68);
    for (let y = -radius; y <= radius; y++) {
      if (y > 0 && y % 4 === 0) continue;
      const span = Math.round(Math.sqrt(radius * radius - y * y));
      ctx.fillStyle = y < -radius * .45 ? '#fff2a3' : y < 0 ? '#ffce66' : '#ff9568';
      ctx.fillRect(centerX - span, centerY + y, span * 2, 1);
    }
  }

  const shade = ctx.createLinearGradient(0, 0, width, 0);
  const margin = Math.max(.03, .5 - 95 / width);
  shade.addColorStop(0, 'rgba(13,20,64,0)');
  shade.addColorStop(margin, 'rgba(13,20,64,.57)');
  shade.addColorStop(.5, 'rgba(13,20,64,.83)');
  shade.addColorStop(1 - margin, 'rgba(13,20,64,.57)');
  if(width > 345) shade.addColorStop(.853, 'rgba(13,20,64,.06)');
  shade.addColorStop(1, 'rgba(13,20,64,0)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, width, height);

  for (const layer of [0, 1]) {
    let x = -2;
    while (x < width) {
      const size = 4 + Math.floor(random() * 9);
      const edge = Math.min(1, Math.abs(x - width / 2) / (width * .32));
      const rise = Math.floor(height * (.045 + random() ** 2 * edge * (layer ? .24 : .36)));
      const top = height - rise;
      ctx.fillStyle = layer ? '#090f28' : '#302566';
      ctx.fillRect(x, top, size, rise);
      if (rise > 7 && random() > .55) {
        ctx.fillRect(x + 1, top - 2, size - 2, 2);
        ctx.fillRect(x + 2, top - 5, 1, 4);
        ctx.fillStyle = '#ff81ac';
        ctx.fillRect(x + 2, top - 5, 1, 1);
      }
      for (let j = top + 2; j < height - 1; j += 3) {
        for (let col = 1; col < size - 1; col += 3) {
          if (random() < .55) continue;
          ctx.fillStyle = layer ? ['#5786dc','#50dbdb','#ffb17c'][Math.floor(random()*3)] : '#8f62c0';
          ctx.fillRect(x + col, j, 1, 1);
        }
      }
      x += size + Math.floor(random() * 3);
    }
  }
  ctx.fillStyle = '#090f28';
  ctx.fillRect(0, height - 2, width, 2);
}
skyline();
new ResizeObserver(skyline).observe(scene);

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
