export function drawChart(canvas, values) {
  const {width, height} = canvas.getBoundingClientRect();
  if (!width || !height) return;
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(scale, scale);
  const pad = 6;
  const low = Math.min(0, ...values);
  const high = Math.max(0, ...values);
  const spread = high - low || 1;
  const y = value => height - pad - (value - low) / spread * (height - 2 * pad);
  const points = values.map((value, index) => [
    pad + (width - 2 * pad) * index / Math.max(1, values.length - 1), y(value)
  ]);
  ctx.strokeStyle = '#d9e2dc';
  for (const level of [low, (low + high) / 2, high]) {
    ctx.beginPath();
    ctx.moveTo(pad, y(level));
    ctx.lineTo(width - pad, y(level));
    ctx.stroke();
  }
  ctx.beginPath();
  points.forEach(([x, ordinate], index) => index ? ctx.lineTo(x, ordinate) : ctx.moveTo(x, ordinate));
  ctx.lineTo(points.at(-1)[0], y(0));
  ctx.lineTo(points[0][0], y(0));
  ctx.closePath();
  ctx.fillStyle = '#e5f3ea';
  ctx.fill();
  ctx.beginPath();
  points.forEach(([x, ordinate], index) => index ? ctx.lineTo(x, ordinate) : ctx.moveTo(x, ordinate));
  ctx.strokeStyle = '#176146';
  ctx.lineWidth = 2.5;
  ctx.stroke();
}
