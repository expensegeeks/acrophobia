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
