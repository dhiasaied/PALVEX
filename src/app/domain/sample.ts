import type { Board, Pallet, Pose, Run, Vehicle } from './model';
import { withLayout } from './model';
import { pack } from './packing';

export const VEHICLES: readonly Vehicle[] = [
  { id: 'city', name: 'City box', plate: 'PX-132', driver: 'Nour Meddeb', length: 413, width: 244, height: 210, payload: 3500, base: 165, perKm: 1.2, handling: 4, axles: 2 },
  { id: 'compact', name: 'Compact van', plate: 'PX-084', driver: 'Ines Gharbi', length: 312, width: 206, height: 195, payload: 1800, base: 120, perKm: 0.95, handling: 4, axles: 2 },
  { id: 'regional', name: 'Regional box', plate: 'PX-208', driver: 'Karim Jaziri', length: 620, width: 246, height: 240, payload: 5600, base: 235, perKm: 1.65, handling: 4, axles: 3 },
];

type Row = [id: string, cargo: string, stop: number, l: number, w: number, h: number, weight: number, rack: string];
const pallets = (rows: Row[]): Pallet[] =>
  rows.map(([id, cargo, stop, l, w, h, weight, rack]) => ({ id, cargo, stop, l, w, h, weight, rack, pose: null, checked: false, loaded: false, issue: '' }));

const run = (r: Partial<Run> & Pick<Run, 'id' | 'title' | 'dock' | 'depart' | 'vehicle' | 'stops' | 'pallets' | 'revenue'>, date: string): Run =>
  ({ delay: 0, sealed: false, archived: false, date, ...r });

/** Four long pallets, three of them already across the floor. The fourth only fits after a new plan. */
export function latePallet(date: string): Run {
  const across = (i: number): Pose => ({ x: i * 120, y: 0, turned: true });
  const list = pallets([
    ['XL-01', 'Countertops', 1, 205, 120, 80, 140, 'A-01'],
    ['XL-02', 'Sign panels', 0, 205, 120, 80, 95, 'B-02'],
    ['XL-03', 'Oak planks', 0, 205, 120, 80, 120, 'C-01'],
    ['XL-04', 'Extra panels', 0, 205, 120, 80, 105, 'D-01'],
  ]);
  return run({
    id: 'PV-485', title: 'Late pallet · Nabeul', dock: 3, depart: '13:30', vehicle: 'city', stops: ['Hammamet', 'Nabeul'], revenue: 480,
    pallets: list.map((p, i) => ({ ...p, pose: i < 3 ? across(i) : null })),
  }, date);
}

export function sampleBoard(date: string): Board {
  const [city, compact, regional] = VEHICLES;
  const sfax = pallets([
    ['PL-001', 'Ceramic tiles', 1, 120, 80, 95, 420, 'A-01'],
    ['PL-002', 'Wall panels', 0, 120, 80, 125, 280, 'B-01'],
    ['PL-003', 'Kitchen fronts', 1, 120, 80, 130, 210, 'A-02'],
    ['PL-004', 'Desk lamps', 0, 120, 80, 110, 160, 'C-01'],
    ['PL-005', 'Sanitary ware', 1, 120, 80, 120, 330, 'A-03'],
    ['PL-006', 'Office chairs', 0, 120, 80, 140, 245, 'B-02'],
    ['PL-007', 'Glass jars', 1, 120, 80, 100, 390, 'C-02'],
    ['PL-008', 'Printer paper', 0, 120, 80, 90, 410, 'D-01'],
    ['PL-009', 'Textile rolls', 1, 120, 80, 135, 190, 'D-02'],
    ['PL-010', 'Studio monitors', 0, 120, 80, 125, 285, 'B-03'],
  ]);
  const sousse = pallets([
    ['PL-021', 'Bottled water', 1, 120, 80, 120, 480, 'A-02'],
    ['PL-022', 'Olive oil', 1, 120, 80, 100, 390, 'B-01'],
    ['PL-023', 'Table linen', 0, 120, 80, 130, 150, 'B-04'],
    ['PL-024', 'Coffee', 0, 100, 80, 110, 210, 'C-03'],
    ['PL-025', 'Hotel soap', 0, 100, 80, 95, 180, 'D-02'],
  ]);
  const bizerte = pallets(Array.from({ length: 8 }, (_, i): Row =>
    [`PL-03${i + 1}`, ['Garden chairs', 'Paint', 'Shelving', 'Door sets', 'Toolboxes', 'Fan heaters', 'Floor boards', 'Fittings'][i], 0, 120, 100, 100 + (i % 4) * 12, 240 + (i % 3) * 45, ['A-01', 'A-04', 'B-02', 'B-03', 'C-01', 'C-04', 'D-01', 'D-03'][i]]));
  return {
    active: 'PV-482',
    vehicles: VEHICLES.map((v) => ({ ...v })),
    runs: [
      run({ id: 'PV-482', title: 'Sfax distribution', dock: 4, depart: '08:30', vehicle: 'city', stops: ['Sousse', 'Sfax'], pallets: withLayout(sfax, pack(sfax, city)), revenue: 940 }, date),
      run({ id: 'PV-483', title: 'Sousse express', dock: 2, depart: '09:35', delay: 20, vehicle: 'compact', stops: ['Hammamet', 'Sousse'], revenue: 520,
        pallets: withLayout(sousse, pack(sousse, compact)).map((p, i) => ({ ...p, checked: i < 3, loaded: i < 2 })) }, date),
      run({ id: 'PV-484', title: 'Bizerte retail', dock: 1, depart: '10:40', vehicle: 'regional', stops: ['Bizerte'], sealed: true, revenue: 610,
        pallets: withLayout(bizerte, pack(bizerte, regional)).map((p) => ({ ...p, checked: true, loaded: true })) }, date),
    ],
  };
}
