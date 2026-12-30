export const C = { ink: '#ede3c7', gold: '#d6b46a', red: '#d56555', dim: '#94a89e', dark: '#071c20', panel: '#102c30' };
export const serif = 'Georgia, Times New Roman, serif';
export const sans = '-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif';
export function text(scene, x, y, value, size = 16, color = C.ink, origin = 0.5) {
  return scene.add.text(x, y, value, { fontFamily: sans, fontSize: `${size}px`, color, resolution: Math.min(2, window.devicePixelRatio || 1) }).setOrigin(origin);
}
export function button(scene, x, y, w, h, icon, label, action, opts = {}) {
  const c = scene.add.container(x, y);
  const bg = scene.add.graphics();
  const draw = (over = false, disabled = false) => {
    bg.clear(); bg.fillStyle(disabled ? 0x122b2e : (over ? 0x31514d : (opts.primary ? 0xb18b49 : 0x19393b)), 1);
    bg.lineStyle(1, opts.primary ? 0xe2c47f : 0x54706a, 1); bg.fillRoundedRect(-w / 2, -h / 2, w, h, 7); bg.strokeRoundedRect(-w / 2, -h / 2, w, h, 7);
  }; draw();
  c.add(bg);
  const color = opts.primary ? '#102326' : C.ink;
  const tx = icon ? x * 0 + 10 : 0;
  if (icon) { const im = scene.add.image(-w / 2 + 24, 0, `icon-${icon}`).setDisplaySize(22, 22); if (opts.primary) im.setTint(0x102326); c.add(im); }
  const t = text(scene, icon ? 10 : 0, 0, label, opts.size || 15, color).setOrigin(0.5); c.add(t);
  c.setSize(w, h).setInteractive({ useHandCursor: true });
  c.on('pointerover', () => { if (!c.getData('disabled')) draw(true); });
  c.on('pointerout', () => draw(false, c.getData('disabled')));
  c.on('pointerdown', () => { if (!c.getData('disabled')) action(); });
  c.enable = value => { c.setData('disabled', !value); c.setAlpha(value ? 1 : 0.42); draw(false, !value); };
  return c;
}
export function iconButton(scene, x, y, icon, action) {
  const c = scene.add.container(x, y); const g = scene.add.graphics();
  g.fillStyle(0x102c30, 0.9); g.lineStyle(1, 0x4e6c65); g.fillCircle(0, 0, 21); g.strokeCircle(0, 0, 21); c.add(g);
  c.add(scene.add.image(0, 0, `icon-${icon}`).setDisplaySize(20, 20)); c.setSize(44, 44).setInteractive({ useHandCursor: true });
  c.on('pointerdown', action); return c;
}
export function modal(scene, title, body, height = 420) {
  const { width: w, height: h } = scene.scale.gameSize;
  const root = scene.add.container(0, 0).setDepth(1000);
  const shade = scene.add.rectangle(w / 2, h / 2, w, h, 0x020b0e, 0.88).setInteractive(); root.add(shade);
  const mw = Math.min(520, w - 28), mh = Math.min(height, h - 28);
  const bg = scene.add.graphics(); bg.fillStyle(0x102c30); bg.lineStyle(1, 0x8d784d); bg.fillRoundedRect(w / 2 - mw / 2, h / 2 - mh / 2, mw, mh, 12); bg.strokeRoundedRect(w / 2 - mw / 2, h / 2 - mh / 2, mw, mh, 12); root.add(bg);
  root.add(text(scene, w / 2, h / 2 - mh / 2 + 34, title, 25, C.gold));
  const content = scene.add.container(w / 2 - mw / 2 + 24, h / 2 - mh / 2 + 70); root.add(content);
  const close = iconButton(scene, w / 2 + mw / 2 - 25, h / 2 - mh / 2 + 25, 'x', () => root.destroy()); root.add(close);
  return { root, content, width: mw - 48, height: mh - 90, close: () => root.destroy() };
}
export function field(parent, label, value = '', area = false) {
  const labelEl = document.createElement('label'); labelEl.className = 'sea-label'; labelEl.textContent = label;
  const input = document.createElement(area ? 'textarea' : 'input'); input.className = 'sea-field'; input.value = value;
  if (area) input.rows = 4; labelEl.append(input); parent.append(labelEl); return input;
}
export function dialogButton(parent, label, primary = false) {
  const b = document.createElement('button'); b.className = `sea-button${primary ? ' primary' : ''}`; b.textContent = label; parent.append(b); return b;
}
export function overlay(html) {
  const root = document.createElement('div'); root.className = 'sea-overlay'; root.innerHTML = html; document.body.append(root);
  root.querySelectorAll('[data-close]').forEach(b => b.onclick = () => root.remove()); return root;
}
