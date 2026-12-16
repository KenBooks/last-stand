import { Component, input, output, signal } from '@angular/core';
import { MadeReader } from '../core/models';

/** A reader's token just made: shown this once, to copy and send them privately. */
@Component({
  selector: 'app-new-token',
  template: `
    <section class="card" aria-live="polite">
      <p><strong>{{ made().name }}</strong>'s token. Copy it now: it isn't shown again. Send it to them privately,
        never in the repo, a PR or an issue.</p>
      <div class="row">
        <input readonly [value]="made().token" aria-label="The reader's token" (focus)="select($event)" />
        <button type="button" (click)="copy()">{{ copied() ? 'Copied' : 'Copy' }}</button>
        <button type="button" (click)="done.emit()">Done</button>
      </div>
      <p class="dim">They put <code>TRACES_TOKEN=&lt;it&gt;</code> in their <code>tools/lab/traces.env</code> and read
        with <code>npm run lab -- trace &lt;code&gt;</code>.</p>
    </section>
  `,
  styles: `
    section { margin-bottom: 16px; border-color: var(--accent); }
    p { margin: 4px 0; }
    .row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin: 8px 0; }
    .row button { margin-top: 0; }
    input { flex: 1 1 320px; min-width: 0; background: var(--bg); color: var(--text); border: 1px solid var(--line);
      border-radius: 6px; padding: 8px 10px; font: 13px ui-monospace, Consolas, monospace; }
    code { font-family: ui-monospace, Consolas, monospace; }
  `,
})
export class NewToken {
  readonly made = input.required<MadeReader>();
  readonly done = output();
  protected readonly copied = signal(false);

  protected select(event: Event): void {
    (event.target as HTMLInputElement).select();
  }

  protected async copy(): Promise<void> {
    await navigator.clipboard.writeText(this.made().token);
    this.copied.set(true);
  }
}
