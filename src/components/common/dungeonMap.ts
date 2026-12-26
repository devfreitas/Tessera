/** Planta de masmorra (tile 960x720, emendável) em linhas finas, usada como fundo do portal. */
const W = 960,
  H = 720;
const rooms: Array<[number, number, number, number]> = [
  [60, 70, 220, 150],
  [380, 40, 180, 120],
  [700, 90, 200, 170],
  [120, 330, 160, 200],
  [430, 300, 240, 160],
  [760, 400, 150, 190],
  [300, 560, 200, 130],
  [620, 560, 110, 110],
  [40, 600, 120, 90],
];
// corredores (x1,y1,x2,y2) — os que tocam a borda do tile continuam no tile vizinho
const halls: Array<[number, number, number, number, number?]> = [
  [280, 130, 380, 130],
  [560, 100, 700, 100],
  [170, 220, 170, 330],
  [470, 160, 470, 300],
  [670, 380, 760, 450],
  [280, 430, 430, 400],
  [200, 530, 300, 600],
  [500, 620, 620, 620],
  [730, 260, 800, 400],
  [0, 150, 60, 150],
  [900, 150, W, 150],
  [0, 440, 120, 440],
  [910, 500, W, 500],
  [90, 0, 90, 70],
  [90, 690, 90, H],
  [800, 0, 800, 90],
  [800, 590, 800, H],
  [470, 0, 470, 40],
  [470, 690, 470, H],
];
const HALL_W = 22;

function buildSvg(): string {
  const parts: string[] = [];
  for (const [x1, y1, x2, y2] of halls) {
    const horiz = Math.abs(y2 - y1) < Math.abs(x2 - x1);
    if (Math.abs(y2 - y1) < 1 || Math.abs(x2 - x1) < 1) {
      const x = Math.min(x1, x2),
        y = Math.min(y1, y2);
      const w = horiz ? Math.abs(x2 - x1) : HALL_W,
        h = horiz ? HALL_W : Math.abs(y2 - y1);
      parts.push(
        `<rect x="${horiz ? x : x - HALL_W / 2}" y="${horiz ? y - HALL_W / 2 : y}" width="${w}" height="${h}"/>`,
      );
    } else {
      // diagonal: desenhada como corredor em "L"
      const hw = HALL_W / 2;
      parts.push(`<rect x="${Math.min(x1, x2)}" y="${y1 - hw}" width="${Math.abs(x2 - x1)}" height="${HALL_W}"/>`);
      parts.push(`<rect x="${x2 - hw}" y="${Math.min(y1, y2)}" width="${HALL_W}" height="${Math.abs(y2 - y1)}"/>`);
    }
  }
  for (const [x, y, w, h] of rooms) {
    parts.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3"/>`);
    // grade interna de 28px, bem discreta
    const g: string[] = [];
    for (let gx = x + 28; gx < x + w; gx += 28) g.push(`M${gx} ${y}V${y + h}`);
    for (let gy = y + 28; gy < y + h; gy += 28) g.push(`M${x} ${gy}H${x + w}`);
    parts.push(`<path d="${g.join('')}" opacity=".35"/>`);
  }
  // pilares e portas
  for (const [x, y, w, h] of rooms) {
    parts.push(`<circle cx="${x + 14}" cy="${y + 14}" r="4"/><circle cx="${x + w - 14}" cy="${y + h - 14}" r="4"/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" fill="none" stroke="#C5A36A" stroke-width="1.2">${parts.join('')}</svg>`;
}

export const DUNGEON_TILE = { w: W, h: H, url: `url("data:image/svg+xml;utf8,${encodeURIComponent(buildSvg())}")` };
