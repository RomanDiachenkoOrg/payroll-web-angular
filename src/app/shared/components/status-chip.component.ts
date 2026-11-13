import { Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-status-chip',
  template: `<span class="status-chip" [class]="'status-chip status-' + cssKey()">{{ status() }}</span>`,
})
export class StatusChipComponent {
  readonly status = input.required<string>();
  readonly cssKey = computed(() => this.status().toLowerCase().replace(/\s+/g, '-'));
}
