import { MAX_PALLETS, SLOTS, type Pallet } from './model';

const HEAD = ['id', 'cargo', 'stop', 'length_cm', 'width_cm', 'height_cm', 'weight_kg'] as const;

/** Quotes a cell and defuses values a spreadsheet would run as a formula. */
const cell = (v: string | number): string => {
  const text = typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v);
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};

export function toCsv(pallets: readonly Pallet[], stops: readonly string[]): string {
  return [HEAD.join(','), ...pallets.map((p) => [p.id, p.cargo, stops[p.stop] ?? '', p.l, p.w, p.h, p.weight].map(cell).join(','))].join('\r\n');
}

function splitLine(line: string): string[] {
  const out: string[] = [];
  let at = '', quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') { at += '"'; i++; } else if (c === '"') quoted = false; else at += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { out.push(at); at = ''; } else at += c;
  }
  return [...out, at].map((s) => s.trim());
}

export interface CsvResult { pallets: Pallet[]; errors: string[] }

export function fromCsv(text: string, stops: readonly string[]): CsvResult {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
  const head = splitLine(lines[0] ?? '').map((h) => h.toLowerCase()), errors: string[] = [], pallets: Pallet[] = [];
  const missing = HEAD.filter((h) => !head.includes(h));
  if (missing.length) return { pallets, errors: [`Missing columns: ${missing.join(', ')}`] };
  for (const [i, line] of lines.slice(1).entries()) {
    const cells = splitLine(line), get = (h: (typeof HEAD)[number]): string => cells[head.indexOf(h)] ?? '';
    const row = i + 2, id = get('id').slice(0, 12).toUpperCase(), stop = stops.findIndex((s) => s.toLowerCase() === get('stop').toLowerCase());
    const [l, w, h, weight] = (['length_cm', 'width_cm', 'height_cm', 'weight_kg'] as const).map((k) => Number(get(k)));
    if (pallets.length >= MAX_PALLETS) { errors.push(`Only the first ${MAX_PALLETS} pallets were read`); break; }
    if (!/^[A-Z0-9-]+$/.test(id)) errors.push(`Row ${row}: the ID may only use letters, digits and dashes`);
    else if (pallets.some((p) => p.id === id)) errors.push(`Row ${row}: ${id} appears twice`);
    else if (stop < 0) errors.push(`Row ${row}: ${get('stop') || 'no stop'} is not on this route`);
    else if (![l, w, h].every((n) => n >= 40 && n <= 300)) errors.push(`Row ${row}: sizes must be between 40 and 300 cm`);
    else if (!(weight > 0 && weight <= 2000)) errors.push(`Row ${row}: weight must be between 1 and 2,000 kg`);
    else pallets.push({ id, cargo: get('cargo').slice(0, 40) || 'Unnamed cargo', stop, l, w, h, weight, rack: SLOTS[pallets.length], pose: null, checked: false, loaded: false, issue: '' });
  }
  return { pallets, errors };
}
