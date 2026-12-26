import { Injectable } from '@angular/core';
import { type RouterStateSnapshot, TitleStrategy } from '@angular/router';

@Injectable()
export class PageTitles extends TitleStrategy {
  override updateTitle(state: RouterStateSnapshot): void {
    const title = this.buildTitle(state);
    document.title = title ? `${title} · PALVEX` : 'PALVEX';
  }
}
