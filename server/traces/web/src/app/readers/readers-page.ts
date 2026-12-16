import { HttpClient } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { errorText, ownerHeaders, readersUrl, readerUrl } from '../core/api';
import { MadeReader, Reader, ReaderList } from '../core/models';
import { When } from '../shared/when';
import { NewToken } from './new-token';
import { TrustedAddresses } from './trusted-addresses';

/** a reader's name, as the service takes one (READER_NAME in readers.mjs) */
const NAME = '[A-Za-z0-9_\\-]{1,40}';

/** Who reads the traces and bug reports with a token of their own (readers.mjs), and, below, the trusted addresses: added by name, each token shown once
 *  as it's made, revoked at once. The owner's alone: the service refuses these calls to anyone else. */
@Component({
  selector: 'app-readers-page',
  imports: [NewToken, TrustedAddresses, When],
  template: `
    <h2>Readers</h2>
    <p class="sub">Collaborators who read the performance traces and bug reports with a token of their own
      (<code>npm run lab -- trace</code>): not this dashboard or the player stats. Revoking one stops their token at
      once.</p>
    <form (submit)="add($event, name.value); name.value = ''">
      <input #name required [pattern]="namePattern" maxlength="40" autocomplete="off" spellcheck="false"
        placeholder="GitHub login, e.g. KenBooks" aria-label="The new reader's name" />
      <button type="submit">Add reader</button>
    </form>
    @if (made(); as m) {
      <app-new-token [made]="m" (done)="made.set(null)" />
    }
    <table>
      <thead><tr><th>Name</th><th>Added</th><th>Last read</th><th></th></tr></thead>
      <tbody>
        @for (r of readers(); track r.name) {
          <tr>
            <td class="code">{{ r.name }}</td>
            <td data-k="added"><app-when [at]="r.made" /></td>
            <td data-k="last read"><app-when [at]="r.lastRead" /></td>
            <td class="num"><button type="button" (click)="revoke(r.name)">Revoke</button></td>
          </tr>
        }
      </tbody>
    </table>
    @if (error()) {
      <p class="empty">{{ error() }}</p>
    } @else if (!readers().length) {
      <p class="empty">No readers: only your own token reads.</p>
    }
    <app-trusted-addresses />
  `,
  styles: `
    form { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 16px; }
    form button { margin-top: 0; }
    input { flex: 0 1 320px; min-width: 0; background: var(--panel); color: var(--text); border: 1px solid var(--line);
      border-radius: 6px; padding: 8px 10px; font: inherit; }
    input:focus { outline: 1px solid var(--accent); border-color: var(--accent); }
    td button { margin-top: 0; padding: 4px 12px; }
    code { font-family: ui-monospace, Consolas, monospace; }
    h2 { font-size: 16px; margin: 0 0 6px; }
  `,
})
export class ReadersPage {
  private readonly http = inject(HttpClient);
  protected readonly namePattern = NAME;
  protected readonly readers = signal<Reader[]>([]);
  protected readonly made = signal<MadeReader | null>(null);
  protected readonly error = signal('');

  constructor() {
    void this.load();
  }

  /** Adds `name` (or makes their token again, after asking: the old one then reads nothing) and shows the token. */
  protected async add(event: Event, typed: string): Promise<void> {
    event.preventDefault();
    const name = typed.trim();
    if (!new RegExp(`^${NAME}$`).test(name)) return this.error.set('A name of letters, digits, - and _ (40 at most).');
    const known = this.readers().some((r) => r.name === name);
    if (known && !confirm(`${name} reads already. Make a new token? Their old one stops working.`)) return;
    await this.run(async () => {
      this.made.set(await firstValueFrom(this.http.put<MadeReader>(readerUrl(name), null, { headers: ownerHeaders })));
    });
  }

  protected async revoke(name: string): Promise<void> {
    if (!confirm(`Revoke ${name}? Their token stops working at once.`)) return;
    if (this.made()?.name === name) this.made.set(null);
    await this.run(() => firstValueFrom(this.http.delete(readerUrl(name), { headers: ownerHeaders })));
  }

  /** `work`, then the list read again; a failure said on the page. */
  private async run(work: () => Promise<unknown>): Promise<void> {
    try {
      await work();
      await this.load();
    } catch (error) {
      this.error.set(errorText(error));
    }
  }

  private async load(): Promise<void> {
    try {
      const list = await firstValueFrom(this.http.get<ReaderList>(readersUrl, { headers: ownerHeaders }));
      this.readers.set(list.readers);
      this.error.set('');
    } catch (error) {
      this.error.set(errorText(error));
    }
  }
}
