import type { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', loadComponent: () => import('./views/tour.component').then((m) => m.TourComponent) },
  { path: 'operations', title: 'Operations', loadComponent: () => import('./views/operations.component').then((m) => m.OperationsComponent) },
  { path: 'warehouse', title: 'Warehouse', loadComponent: () => import('./views/warehouse.component').then((m) => m.WarehouseComponent) },
  { path: 'planner', title: 'Planner', loadComponent: () => import('./views/planner.component').then((m) => m.PlannerComponent) },
  { path: 'manifest', title: 'Manifest', loadComponent: () => import('./views/manifest.component').then((m) => m.ManifestComponent) },
  { path: 'route', title: 'Route', loadComponent: () => import('./views/route.component').then((m) => m.RouteComponent) },
  { path: 'fleet', title: 'Fleet', loadComponent: () => import('./views/fleet.component').then((m) => m.FleetComponent) },
  { path: 'costs', title: 'Costs', loadComponent: () => import('./views/costs.component').then((m) => m.CostsComponent) },
  { path: '**', redirectTo: '' },
];
