import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { errorText, ownerHeaders, trustedUrl, trustedAddressUrl } from '../core/api';
import { TrustedList } from '../core/models';
import { When } from '../shared/when';

/** The addresses never held to an address's own daily limits (trusted.mjs): added here, or in Dokci's
 *  LS_TRACES_TRUSTED (shown, changed only there). The owner's own address is offered as they read the page. */
@Component({
  selector: 'app-trusted-addresses',
  imports: [When],
  template: `
    <h2>Trusted addresses</h2>
    <p class="sub">Public IPs whose games aren't held to the daily limits on performance reports (10 a day), bug reports
      and heartbeats: yours and testers', testing. Takes effect at their next send.</p>
    @if (yoursUntrusted(); as yours) {
      <p>You're on <code>{{ yours }}</code>.
        <button type="button" class="inline" (click)="add(yours, 'owner')">Trust this address</button></p>
    }
    <form (submit)="submit($event, address.value, note.value); address.value = ''; note.value = ''">
      <input #address required autocomplete="off" spellcheck="false" placeholder="203.0.113.7"
        aria-label="An address to trust" />
      <input #note maxlength="60" autocomplete="off" placeholder="Whose (optional)" aria-label="Whose address it is" />
      <button type="submit">Trust address</button>
    </form>
    <table>
      <thead><tr><th>Address</th><th>Whose</th><th>Added</th><th></th></tr></thead>
      <tbody>
        @for (a of list()?.addresses ?? []; track a.address) {
          <tr>
            <td class="code">{{ a.address }}</td>
            <td data-k="whose">{{ a.note || '-' }}</td>
            <td data-k="added"><app-when [at]="a.added" /></td>
            <td class="num"><button type="button" (click)="remove(a.address)">Remove</button></td>
          </tr>
        }
        @for (a of list()?.fromSetting ?? []; track a) {
          <tr><td class="code">{{ a }}</td><td class="dim" colspan="3">Dokci's LS_TRACES_TRUSTED (changed there)</td></tr>
        }
      </tbody>
    </table>
    @if (error()) {
      <p class="empty">{{ error() }}</p>
    } @else if (list() && !list()!.addresses.length && !list()!.fromSetting.length) {
      <p class="empty">No trusted addresses: every address is held to the limits.</p>
    }
  `,
  styles: `
    h2 { font-size: 16px; margin: 32px 0 6px; }
    form { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 16px; }
    form button, button.inline { margin-top: 0; }
    button.inline { margin-left: 8px; padding: 4px 12px; }
    input { flex: 0 1 240px; min-width: 0; background: var(--panel); color: var(--text); border: 1px solid var(--line);
      border-radius: 6px; padding: 8px 10px; font: inherit; }
    input:focus { outline: 1px solid var(--accent); border-color: var(--accent); }
    td button { margin-top: 0; padding: 4px 12px; }
    code { font-family: ui-monospace, Consolas, monospace; }
  `,
})
export class TrustedAddresses {
  private readonly http = inject(HttpClient);
  protected readonly list = signal<TrustedList | null>(null);
  protected readonly error = signal('');
  /** The address the page is read from, when no list trusts it yet. */
  protected readonly yoursUntrusted = computed(() => {
    const list = this.list();
    if (!list?.yours) return '';
    const known = list.addresses.some((a) => a.address === list.yours) || list.fromSetting.includes(list.yours);
    return known ? '' : list.yours;
  });

  constructor() {
    void this.load();
  }

  protected submit(event: Event, address: string, note: string): void {
    event.preventDefault();
    void this.add(address.trim(), note.trim());
  }

  protected async add(address: string, note: string): Promise<void> {
    await this.run(() => firstValueFrom(this.http.put(trustedAddressUrl(address, note), null, { headers: ownerHeaders })));
  }

  protected async remove(address: string): Promise<void> {
    if (!confirm(`Hold ${address} to the daily limits again?`)) return;
    await this.run(() => firstValueFrom(this.http.delete(trustedAddressUrl(address), { headers: ownerHeaders })));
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
      this.list.set(await firstValueFrom(this.http.get<TrustedList>(trustedUrl, { headers: ownerHeaders })));
      this.error.set('');
    } catch (error) {
      this.error.set(errorText(error));
    }
  }
}
