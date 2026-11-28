import { Directive, Input, TemplateRef, ViewContainerRef, inject } from '@angular/core';
import { AuthService } from '../core/auth/auth.service';

@Directive({ selector: '[appHasPermission]' })
export class HasPermissionDirective {
  private readonly templateRef = inject(TemplateRef<unknown>);
  private readonly viewContainer = inject(ViewContainerRef);
  private readonly auth = inject(AuthService);

  @Input({ alias: 'appHasPermission', required: true })
  set permission(value: string) {
    this.viewContainer.clear();
    if (this.auth.has(value)) {
      this.viewContainer.createEmbeddedView(this.templateRef);
    }
  }
}
