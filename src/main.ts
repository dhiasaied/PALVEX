import '@fontsource-variable/onest';
import '@fontsource-variable/sometype-mono';
import './styles/tokens.css';
import './styles/base.css';
import './styles/controls.css';
import './styles/print.css';
import { inject, provideZonelessChangeDetection } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter, TitleStrategy, withComponentInputBinding, withHashLocation, withInMemoryScrolling, withNavigationErrorHandler } from '@angular/router';
import { provideNgtRenderer } from 'angular-three/dom';
import { AppComponent } from './app/app.component';
import { routes } from './app/app.routes';
import { ToastService } from './app/core/toast.service';
import { PageTitles } from './app/core/page-titles';

bootstrapApplication(AppComponent, {
  providers: [
    provideZonelessChangeDetection(),
    provideNgtRenderer(),
    provideRouter(routes, withHashLocation(), withComponentInputBinding(), withInMemoryScrolling({ scrollPositionRestoration: 'top' }), withNavigationErrorHandler((e) => {
      console.error(e.error);
      inject(ToastService).show('That page did not load. Check the connection and try again.');
    })),
    { provide: TitleStrategy, useClass: PageTitles },
  ],
}).catch(console.error);
