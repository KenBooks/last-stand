// Record the browser compositor live. Keep the transport cadence with each take for review.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';

/** Read the browser's graphics diagnostics and the adapter Bulwark actually received. */
export async function graphics(page) {
  const tab = await page.context().newPage();
  try {
    await tab.goto('chrome://gpu');
    await tab.getByText(/WebGPU/).first().waitFor({ timeout: 4000 }).catch(() => {});
    const report = await tab.evaluate(() => {
      const root = document.querySelector('info-view')?.shadowRoot ?? document;
      return root.querySelector('#content')?.innerText.slice(0, 1100) ?? root.host.innerText.slice(0, 1100);
    });
    const cdp = await page.context().browser().newBrowserCDPSession();
    const { gpu } = await cdp.send('SystemInfo.getInfo');
    await cdp.detach();
    const engine = await page.evaluate(async () => (await import('/src/engine/said.ts')).deviceSaid());
    return {
      engine, status: report, webgpu: gpu.featureStatus.webgpu, renderer: gpu.auxAttributes.glRenderer,
      adapters: gpu.devices.map(device => device.deviceString),
    };
  } finally {
    await tab.close();
    await page.bringToFront();
  }
}

/** Chrome's own tab stream, encoded continuously with its original frame timestamps. */
export async function record(page, path, play) {
  if (process.env.LAB_TAB_CAPTURE !== '1') throw Error('Start lab:serve with LAB_TAB_CAPTURE=1');
  const capture = await page.evaluateHandle(async () => {
    const stream = await Promise.race([
      navigator.mediaDevices.getDisplayMedia({
        preferCurrentTab: true, audio: false, monitorTypeSurfaces: 'exclude', surfaceSwitching: 'exclude',
        video: {
          frameRate: { ideal: 40, max: 45 }, displaySurface: 'browser',
          width: { ideal: innerWidth }, height: { ideal: innerHeight },
        },
      }),
      new Promise((_, reject) => setTimeout(() => reject(Error('No tab stream')), 5000)),
    ]);
    const track = stream.getVideoTracks()[0];
    if (track.getSettings().displaySurface !== 'browser') {
      track.stop();
      throw Error('Expected tab capture');
    }
    const chunks = [];
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=h264')
      ? 'video/webm;codecs=h264' : 'video/webm;codecs=vp8';
    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 18000000 });
    recorder.ondataavailable = event => chunks.push(event.data);
    recorder.start(500);
    return { recorder, chunks, track };
  });
  try {
    await play();
  } finally {
    const data = await capture.evaluate(async ({ recorder, chunks, track }) => {
      const done = new Promise(resolve => { recorder.onstop = resolve; });
      recorder.stop();
      await done;
      track.stop();
      const reader = new FileReader();
      const loaded = new Promise(resolve => { reader.onload = () => resolve(reader.result.split(',')[1]); });
      reader.readAsDataURL(new Blob(chunks));
      return loaded;
    });
    await capture.dispose();
    writeFileSync(path + '.webm', Buffer.from(data, 'base64'));
  }
  const encoder = spawn('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y', '-i', path + '.webm', '-an', '-fps_mode', 'vfr',
    '-c:v', 'libx264', '-threads', '4', '-preset', 'veryfast', '-pix_fmt', 'yuv420p',
    '-crf', '17', '-maxrate', '4650k', '-bufsize', '4800k', '-movflags', '+faststart', path + '.mp4',
  ], { windowsHide: true, timeout: 32000 });
  let error = '';
  encoder.stderr.on('data', data => { error += data; });
  const code = await new Promise((resolve, reject) => {
    encoder.once('error', reject);
    encoder.once('close', resolve);
  });
  if (code !== 0) throw Error('encoder: ' + error);
  return 'Recorded ' + path + '.mp4';
}
