// The code arrives as a picture. The same modules are drawn again in the brand's green with the mark in the middle;
// anything that is not read with certainty keeps the picture that arrived.
const INK = "#0f5a2c", LIME = "#b7e78e", MARK_INK = "#101211";
const MARK = "M25 8H53.17Q55.84 8 53.95 9.89L40.0 23.84Q38.24 25.6 35.75 25.6H23.65Q21.16 25.6 19.4 27.36L10.73 36.03Q8 38.76 8 34.9V25C8 14.8 14.8 8 25 8Z";

export function readModules({data, width, height}) {
  const dark = (x, y) => {const i = (y * width + x) * 4;return data[i + 3] > 127 && data[i] * .299 + data[i + 1] * .587 + data[i + 2] * .114 < 128;};
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (dark(x, y)) {if (x < x0) x0 = x;if (x > x1) x1 = x;if (y < y0) y0 = y;if (y > y1) y1 = y;}
  const side = x1 - x0 + 1;
  if (side < 21 || side !== y1 - y0 + 1) return null;
  let run = 0;
  while (run < side && dark(x0 + run, y0)) run++;
  const unit = run / 7, n = side / unit;
  if (!Number.isInteger(unit) || !Number.isInteger(n) || n < 21 || n > 177 || (n - 17) % 4) return null;
  const grid = Array.from({length: n}, (_, r) => Array.from({length: n}, (_, c) => dark(x0 + Math.floor((c + .5) * unit), y0 + Math.floor((r + .5) * unit))));
  for (const [top, left] of [[0, 0], [0, n - 7], [n - 7, 0]]) for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
    const edge = Math.min(r, c, 6 - r, 6 - c);
    if (grid[top + r][left + c] !== (edge !== 1)) return null;
  }
  for (let i = 8; i < n - 8; i++) if (grid[6][i] !== (i % 2 === 0) || grid[i][6] !== (i % 2 === 0)) return null;
  return grid;
}

// How much of the code may be covered is written in the code itself.
export const levelOf = grid => ({"11": "L", "10": "M", "01": "Q", "00": "H"})[`${+grid[8][0]}${+grid[8][1]}`];

export function brandSvg(grid) {
  const n = grid.length, level = levelOf(grid), share = {M: .16, Q: .2, H: .2}[level];
  let tile = share ? Math.round(n * share) : 0;
  if (tile && tile % 2 === 0) tile--;
  const from = (n - tile) / 2, to = from + tile, inTile = (r, c) => tile && r >= from && r < to && c >= from && c < to;
  let d = "";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (!grid[r][c] || inTile(r, c)) continue;
    let w = 1;
    while (c + w < n && grid[r][c + w] && !inTile(r, c + w)) w++;
    d += `M${c} ${r}h${w}v1h-${w}z`;
    c += w - 1;
  }
  const box = tile - 1, at = from + .5, inner = box * .66, k = inner / 64, o = at + (box - inner) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 ${n + 8} ${n + 8}" shape-rendering="crispEdges"><rect x="-4" y="-4" width="${n + 8}" height="${n + 8}" fill="#fff"/><path d="${d}" fill="${INK}"/>` +
    (tile ? `<g shape-rendering="geometricPrecision"><rect x="${at}" y="${at}" width="${box}" height="${box}" rx="${box * .24}" fill="${LIME}"/><g transform="translate(${o} ${o}) scale(${k})" fill="${MARK_INK}"><path d="${MARK}"/><path transform="rotate(180 32 32)" d="${MARK}"/></g></g>` : "") + "</svg>";
}

export async function brandQr(url) {
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;canvas.height = image.naturalHeight;
    const ctx = canvas.getContext("2d", {willReadFrequently: true});
    ctx.drawImage(image, 0, 0);
    const grid = readModules(ctx.getImageData(0, 0, canvas.width, canvas.height));
    return grid ? "data:image/svg+xml;charset=utf-8," + encodeURIComponent(brandSvg(grid)) : url;
  } catch {return url;}
}
