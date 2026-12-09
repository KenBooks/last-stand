// Fault notice delivery (src/engine/said.ts): sending a fault report recovers instead of freezing on
// "Sending the report..." when packing or delivery throws, preserves status text if another fault arrives mid-send,
// and includes pre-device adapter diagnostics recorded via noteDevice.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clearFaults, fault, noteDevice, sendReport } from '../../../src/engine/said.ts';

function fakeDom() {
  const makeEl = (tag) => {
    const el = {
      tag,
      id: '',
      textContent: '',
      disabled: false,
      style: { cssText: '', opacity: '', cursor: '' },
      children: [],
      removed: false,
      append(...nodes) { this.children.push(...nodes); },
      addEventListener() {},
      remove() { this.removed = true; },
    };
    return el;
  };
  const body = makeEl('body');
  const prev = globalThis.document;
  globalThis.document = { body, createElement: makeEl };
  return () => { globalThis.document = prev; };
}

test('sendReport recovers and re-enables the button if delivery throws, then succeeds on retry', async () => {
  const restore = fakeDom();
  try {
    clearFaults();
    noteDevice('the device: no WebGPU adapter (webgl ARM / Mali-G57)');
    fault('the engine did not start', 'No suitable graphics adapter found');
    const notice = globalThis.document.body.children[0];
    const [line, sender] = notice.children;

    await sendReport(sender, async () => {
      throw new TypeError("Cannot read properties of undefined (reading 'getPixelRatio')");
    });
    assert.equal(sender.disabled, false);
    assert.equal(sender.style.opacity, '');
    assert.equal(sender.removed, false);
    assert.match(line.textContent, /couldn't be sent.*getPixelRatio/);

    let sentLines = [];
    await sendReport(sender, async (lines) => {
      sentLines = lines;
      // A late fault arriving while sending must not overwrite "Sending the report..."
      fault('said', 'late error during send');
      assert.equal(line.textContent, 'Sending the report...');
      return { code: 'ABCD-1234' };
    });
    assert.equal(sentLines[0], 'the device: no WebGPU adapter (webgl ARM / Mali-G57)');
    assert.match(sentLines[1], /1\. the engine did not start: No suitable graphics adapter found/);
    assert.equal(line.textContent, 'Report sent, thank you. Its code: ABCD-1234');
    assert.equal(sender.removed, true);

    // A fault arriving after the report was sent must not overwrite the report code.
    fault('said', 'after send');
    assert.equal(line.textContent, 'Report sent, thank you. Its code: ABCD-1234');
  } finally {
    clearFaults();
    restore();
  }
});
