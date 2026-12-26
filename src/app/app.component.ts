import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SceneHostService } from './core/scene-host.service';
import { SceneComponent } from './scene/scene.component';
import { HeaderComponent } from './ui/header.component';
import { ToastComponent } from './ui/toast.component';

@Component({
  selector: 'pvx-root',
  imports: [RouterOutlet, HeaderComponent, ToastComponent, SceneComponent],
  template: `
    <pvx-header />
    <main><router-outlet /></main>
    <pvx-toast />
    @defer (when host.wanted()) { <pvx-scene /> }
  `,
  styles: `main { display: block; } @media (max-width: 800px) { main { padding-bottom: calc(60px + env(safe-area-inset-bottom)); } }`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppComponent { protected readonly host = inject(SceneHostService); }
