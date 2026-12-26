/** Shared floor plan of the warehouse, in metres. */
export const RACK_XS = [-8.25, -2.75, 2.75, 8.25] as const;
export const RACK_Z = -8;
export const DOCK_XS = [-8.4, -2.8, 2.8, 8.4] as const;
/** Where the forklift sets a pallet down behind a truck. */
export const DOCK_Z = 2.7;
export const TRUCK_REAR = 4.3;
export const SLAB = { x: 12.6, back: -9.6, front: 13.4 } as const;
/** The pick level of the racks. */
export const PICK = 1;
