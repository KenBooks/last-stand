import { Component, computed, input, output } from '@angular/core';
import { SettingAddress, TrustedAddress } from '../core/models';
import { When } from '../shared/when';

/** Counts over 24 h, 7 d and 30 d, as "1 / 4 / 9". */
const spans = (counts: number[]): string => counts.join(' / ');

/** A trusted address's row: whose, added, last seen, its traces and bug reports over 24 h / 7 d / 30 d, and Remove
 *  (none for Dokci's, which is changed there). */
@Component({
  selector: 'tr[appTrustedRow]',
  imports: [When],
  template: `
    <td class="code">{{ row().address }}</td>
    @if (added(); as a) {
      <td data-k="whose">{{ a.note || '-' }}</td>
      <td data-k="added"><app-when [at]="a.added" /></td>
    } @else {
      <td class="dim" colspan="2">Dokci's LS_TRACES_TRUSTED (changed there)</td>
    }
    <td data-k="last seen"><app-when [at]="row().lastSeen" /></td>
    <td class="num" data-k="perf reports" title="the last 24 hours / 7 days / 30 days">{{ traces() }}</td>
    <td class="num" data-k="bug reports" title="the last 24 hours / 7 days / 30 days">{{ reports() }}</td>
    <td class="num">
      @if (added()) {
        <button type="button" (click)="remove.emit(row().address)">Remove</button>
      }
    </td>
  `,
  styles: `button { margin-top: 0; padding: 4px 12px; }`,
})
export class TrustedRow {
  readonly row = input.required<SettingAddress | TrustedAddress>({ alias: 'appTrustedRow' });
  readonly remove = output<string>();
  /** The row as one the dashboard added (a note, when), or null for Dokci's. */
  protected readonly added = computed(() => {
    const row = this.row();
    return 'added' in row ? row : null;
  });
  protected readonly traces = computed(() => spans(this.row().sends.trace));
  protected readonly reports = computed(() => spans(this.row().sends.report));
}
