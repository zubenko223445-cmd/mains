// Render a short, editable chroma-key clip locally in the browser.
export async function exportCampaignVideo(format, onProgress, scene = 'overlay') {
  if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) {
    throw new Error('Экспорт видео доступен в браузере с поддержкой записи Canvas.');
  }
  const portrait = format === 'tiktok';
  const canvas = document.createElement('canvas');
  canvas.width = portrait ? 1080 : 1920;
  canvas.height = portrait ? 1920 : 1080;
  const ctx = canvas.getContext('2d');
  const image = new Image();
  image.src = '/brand/campaign/' + format + (scene === 'intro' ? '-intro.svg' : '-overlay.svg');
  await image.decode();
  const mimeType = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
    .find(type => MediaRecorder.isTypeSupported(type));
  if (!mimeType) throw new Error('Этот браузер не поддерживает экспорт WebM.');
  const stream = canvas.captureStream(30);
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 8_000_000 });
  const chunks = [];
  recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
  const done = new Promise((resolve, reject) => {
    recorder.onstop = resolve;
    recorder.onerror = () => reject(new Error('Не удалось записать видео.'));
  });
  const twitch = format === 'twitch';
  const duration = 8000;
  function draw(t) {
    const p = Math.min(t / duration, 1);
    if (scene === 'intro') {
      const zoom = 1 + .025 * (1 - Math.cos(p * Math.PI * 2)) / 2;
      const width = canvas.width * zoom;
      const height = canvas.height * zoom;
      ctx.globalAlpha = 1;
      ctx.drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
      onProgress(Math.round(p * 100));
      return;
    }
    const enter = Math.min(1, p / .09);
    const exit = Math.min(1, (1 - p) / .08);
    const alpha = twitch ? 1 : Math.min(enter, exit);
    const dy = twitch ? -3 * Math.sin(p * Math.PI * 4) : 32 * (1 - enter) + 20 * (1 - exit);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#00ff00';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.globalAlpha = alpha;
    ctx.drawImage(image, 0, dy);
    ctx.globalAlpha = 1;
    onProgress(Math.round(p * 100));
  }
  draw(0);
  recorder.start();
  await new Promise(resolve => {
    const start = performance.now();
    function frame(now) {
      const elapsed = now - start;
      draw(Math.min(elapsed, duration));
      if (elapsed < duration) requestAnimationFrame(frame);
      else resolve();
    }
    requestAnimationFrame(frame);
  });
  recorder.stop();
  await done;
  stream.getTracks().forEach(track => track.stop());
  const url = URL.createObjectURL(new Blob(chunks, { type: 'video/webm' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'kvestli-' + format + (scene === 'intro' ? '-intro' : '-green') + '.webm';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
