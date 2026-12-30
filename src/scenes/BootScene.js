import { registerIcons } from '../icons.js';
import { SevenSeas } from '../game/engine.js';
import { SeaLink } from '../net.js';
import { C, serif, text, button, iconButton, field, dialogButton, overlay } from '../ui.js';
import { haptic } from '../haptics.js';

export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }
  preload() {
    this.load.spritesheet('cards', 'assets/faces.webp', { frameWidth: 200, frameHeight: 350 });
    this.load.spritesheet('backs', 'assets/backs.webp', { frameWidth: 200, frameHeight: 350 });
    registerIcons(this, ['play', 'users', 'bot', 'book-open', 'x', 'copy', 'hand', 'crosshair', 'archive', 'arrow-right', 'log-out', 'pause', 'rotate-ccw', 'wifi', 'swords', 'check', 'anchor']);
  }
  create() {
    this.cameras.main.setBackgroundColor('#071c20');
    this.menuRoot = this.add.container(0, 0);
    this.makeMenu(); this.scale.on('resize', () => this.makeMenu());
    this.input.keyboard.on('keydown-ENTER', () => { if (!this.engine && !document.querySelector('.sea-overlay')) this.startPractice(); });
    this.input.keyboard.on('keydown-SPACE', () => { if (this.engine && !document.querySelector('.sea-overlay')) this.flip(); });
    this.input.keyboard.on('keydown-B', () => { if (this.engine && !document.querySelector('.sea-overlay')) this.action('bow'); });
    this.input.keyboard.on('keydown-N', () => { if (this.engine?.phase === 'between') this.action('next'); });
    this.input.keyboard.on('keydown-R', () => { if (this.engine?.phase === 'gameover') this.leave(); });
    this.input.keyboard.on('keydown-ESC', () => { if (!document.querySelector('.sea-overlay')) this.rules(); });
    this.input.keyboard.on('keydown-P', () => this.rules());
  }
  clearMenu() { if (this.menuRoot) { this.menuRoot.destroy(true); this.menuRoot = this.add.container(0, 0); } }
  makeMenu() {
    if (this.engine) return; this.clearMenu(); this.cameras.resize(this.scale.gameSize.width, this.scale.gameSize.height);
    const { width: w, height: h } = this.scale.gameSize;
    const g = this.add.graphics(); this.menuRoot.add(g);
    g.fillStyle(0x071c20); g.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) { g.lineStyle(1, 0x244348, 0.35); g.beginPath(); for (let x = 0; x <= w; x += 20) { const y = h * 0.73 + i * 13 + Math.sin(x / 90 + i * 0.45) * 8; if (!x) g.moveTo(x, y); else g.lineTo(x, y); } g.strokePath(); }
    const cx = w / 2, compact = h < 590;
    const title = this.add.text(cx, compact ? 75 : h * 0.17, 'SEVEN SEAS', { fontFamily: serif, fontSize: `${Math.min(62, w / 7)}px`, color: C.gold, letterSpacing: 4 }).setOrigin(0.5); this.menuRoot.add(title);
    this.menuRoot.add(text(this, cx, compact ? 115 : h * 0.17 + 54, 'SHOOT FIRST. ESCAPE LAST.', 12, C.dim));
    const fan = this.add.container(cx, compact ? 205 : h * 0.38); this.menuRoot.add(fan);
    [49, 25, 4, 15].forEach((f, i) => { const im = this.add.image((i - 1.5) * 46, Math.abs(i - 1.5) * 8, 'cards', f).setDisplaySize(92, 161).setAngle((i - 1.5) * 13); fan.add(im); });
    const bw = Math.min(310, w - 40), by = compact ? 330 : Math.min(h - 185, h * 0.59);
    this.menuRoot.add(button(this, cx, by, bw, 50, 'bot', 'Practice with 3 bots', () => this.startPractice(), { primary: true }));
    this.menuRoot.add(button(this, cx, by + 62, bw, 48, 'users', 'Create multiplayer room', () => this.hostRoom()));
    this.menuRoot.add(button(this, cx, by + 122, bw, 48, 'wifi', 'Join with invite code', () => this.joinRoom()));
    this.menuRoot.add(button(this, cx, by + 176, bw, 38, 'book-open', 'How to play', () => this.rules(), { size: 13 }));
    this.menuRoot.add(text(this, cx, h - 15, '2–8 captains · 52 cards · Blood & Brine deck', 11, C.dim));
  }
  startPractice() {
    this.link?.close(); this.link = null; this.localId = 0; this.hosting = true;
    this.engine = new SevenSeas(['You', '§Anne', '§Black Sam', '§Mary']);
    this.enterGame(); this.engine.begin(performance.now());
  }
  enterGame() {
    this.clearMenu(); this.menuRoot.destroy(true); this.menuRoot = null;
    this.gameRoot = this.add.container(0, 0); this.cardViews = []; this.lastLog = ''; this.lastPhase = '';
    this.scale.on('resize', this.redraw, this); this.events.once('shutdown', () => this.link?.close());
    this.redraw();
  }
  redraw() {
    if (!this.gameRoot) return; this.gameRoot.destroy(true); this.cardViews = [];
    const { width: w, height: h } = this.scale.gameSize; this.cameras.resize(w, h);
    const g = this.add.graphics(); this.gameRoot.add(g); g.fillStyle(0x071c20); g.fillRect(0, 0, w, h);
    g.fillStyle(0x0d292d); g.fillEllipse(w / 2, h * 0.48, w * 1.25, h * 0.85);
    for (let i = 0; i < 12; i++) { g.lineStyle(1, 0x315052, 0.22); g.beginPath(); for (let x = 0; x <= w; x += 30) { const y = h * 0.39 + i * 12 + Math.sin(x / 100 + i) * 5; if (!x) g.moveTo(x, y); else g.lineTo(x, y); } g.strokePath(); }
    this.gameRoot.add(iconButton(this, 25, 25, 'book-open', () => this.rules()));
    this.gameRoot.add(iconButton(this, w - 25, 25, 'log-out', () => this.leave()));
    this.roundText = text(this, w / 2, 19, '', 12, C.gold); this.gameRoot.add(this.roundText);
    this.statusText = text(this, w / 2, 45, '', 13, C.ink); this.gameRoot.add(this.statusText);
    this.timerText = text(this, w / 2, h * 0.44, '', 48, C.gold); this.gameRoot.add(this.timerText);
    this.messageText = text(this, w / 2, h * 0.51, '', 13, C.dim); this.gameRoot.add(this.messageText);
    this.deckText = text(this, w / 2, h * 0.62, '', 11, C.dim); this.gameRoot.add(this.deckText);
    this.deckImage = this.add.image(w / 2, h * 0.57, 'backs', 0).setDisplaySize(43, 75); this.gameRoot.add(this.deckImage);
    this.empireImages = []; this.gameRoot.add(text(this, w / 2, h * 0.295, 'EMPIRE', 9, C.dim));
    const cardH = Math.min(128, h * 0.19), cardW = cardH * 200 / 350;
    this.engine.players.forEach(p => {
      const local = p.id === this.localId;
      const others = this.engine.players.filter(q => q.id !== this.localId);
      let x, y;
      if (local) { x = w / 2; y = h - cardH / 2 - 115; }
      else {
        const oi = others.findIndex(q => q.id === p.id), n = others.length;
        if (w > h * 1.1 && n >= 3) {
          if (oi === 0) { x = cardW * 0.65; y = h * 0.48; }
          else if (oi === n - 1) { x = w - cardW * 0.65; y = h * 0.48; }
          else { const m = n - 2; x = w * (oi / (m + 1)); y = h * 0.16; }
        } else { x = w * (oi + 1) / (n + 1); y = h * 0.16; }
      }
      const name = text(this, x, y - cardH / 2 - 13, `${p.name}${p.id === this.engine.active ? ' · DRAW' : ''}`, local ? 13 : 11, p.id === this.engine.active ? C.gold : C.ink); this.gameRoot.add(name);
      const score = text(this, x, y + cardH / 2 + 13, '', 11, C.dim); this.gameRoot.add(score);
      const c = p.loot[p.loot.length - 1];
      let im;
      if (c) im = this.add.image(x, y, 'cards', this.frame(c));
      else { im = this.add.image(x, y, 'backs', 0).setAlpha(0.13); }
      im.setDisplaySize(cardW, cardH); this.gameRoot.add(im);
      const ring = this.add.graphics(); this.gameRoot.add(ring);
      this.cardViews.push({ p, name, score, im, ring, x, y, cardW, cardH, c });
      if (!local && p.status !== 'dead') {
        im.setInteractive({ useHandCursor: true });
        im.on('pointerdown', () => {
          if (this.engine.phase === 'steal' && this.engine.stealBy === this.localId) this.action('steal', p.id);
          else this.action('shoot', p.id);
        });
      }
    });
    const by = h - 61, gap = 8, bw = Math.min(190, (w - 28 - gap * 2) / 3);
    this.flipBtn = button(this, w / 2 - bw - gap, by, bw, 54, 'arrow-right', this.touch ? 'DRAW' : 'DRAW · SPACE', () => this.flip(), { primary: true, size: 12 });
    this.bowBtn = button(this, w / 2, by, bw, 54, 'archive', this.touch ? 'BOW OUT' : 'BOW OUT · B', () => this.action('bow'), { size: 12 });
    this.nextBtn = button(this, w / 2 + bw + gap, by, bw, 54, 'swords', 'NEXT SEA', () => this.action('next'), { size: 12 });
    this.gameRoot.add([this.flipBtn, this.bowBtn, this.nextBtn]);
    this.logText = text(this, w / 2, h - 100, '', 11, C.dim); this.gameRoot.add(this.logText);
    this.duelText = text(this, w / 2, h * 0.69, '', 13, C.red); this.gameRoot.add(this.duelText);
    this.refresh(performance.now());
  }
  frame(c) {
    const order = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
    const shift = { spades: 1, hearts: 13, clubs: 15, diamonds: 14 }[c.suit];
    return shift + order.indexOf(c.rank);
  }
  refresh(now) {
    if (!this.engine || !this.gameRoot) return;
    const e = this.engine, me = e.players[this.localId];
    this.roundText.setText(`ROUND ${e.round} / 7    ·    ${e.deck.length} IN DECK`);
    this.statusText.setText(e.phase === 'gameover' ? 'THE VOYAGE IS OVER' : e.phase === 'steal' ? `${e.players[e.stealBy]?.name} claims a card` : e.phase === 'flip' ? `${e.players[e.active]?.name} must draw` : e.phase === 'between' ? 'THE SEA GROWS QUIET' : e.phase === 'grace' ? 'THE SEVEN-SECOND GRACE' : e.phase === 'solo' ? 'LAST CAPTAIN STANDING' : '');
    this.timerText.setText(e.phase === 'grace' ? Math.max(1, Math.ceil((e.deadline - now) / 1000)) : e.phase === 'flip' ? '⚓' : e.phase === 'solo' ? `${e.soloCount} / 7` : '');
    this.messageText.setText(e.phase === 'gameover' ? this.winners() : e.phase === 'steal' && e.stealBy === this.localId ? 'Tap a rival’s loot to steal its top card' : e.phase === 'grace' && me?.status === 'out' ? 'Buried. You can still shoot an undefended rival.' : e.phase === 'grace' ? 'Tap a rival to fire · matching top values duel' : e.phase === 'solo' ? 'Draw again or bow out · seven pulls at most' : e.phase === 'between' ? 'Start the next sea when every captain is ready' : '');
    this.deckText.setText(`${e.tracker.length} ROUND CARD${e.tracker.length === 1 ? '' : 'S'} BURNED`);
    this.flipBtn.enable((e.phase === 'flip' && e.active === this.localId) || (e.phase === 'solo' && me?.status === 'in'));
    this.flipBtn.setVisible(e.phase !== 'between' && e.phase !== 'gameover');
    this.bowBtn.enable((e.phase === 'grace' || e.phase === 'solo') && me?.status === 'in');
    this.bowBtn.setVisible(e.phase !== 'between' && e.phase !== 'gameover');
    this.nextBtn.enable(e.phase === 'between' || e.phase === 'gameover');
    this.nextBtn.setVisible(e.phase === 'between' || e.phase === 'gameover');
    const duels = e.duels(); this.duelText.setText(duels.length ? `DUEL: ${duels.map(g => g.map(p => p.name).join(' vs ')).join(' · ')}` : '');
    this.logText.setText(e.logs[0] || '');
    for (const v of this.cardViews) {
      const p = e.players[v.p.id], c = p.loot[p.loot.length - 1];
      v.name.setText(`${p.name}${p.id === e.active && e.phase === 'flip' ? ' · DRAW' : ''}`);
      v.name.setColor(p.id === e.active ? C.gold : C.ink);
      v.score.setText(`${p.status === 'in' ? 'AT SEA' : p.status === 'out' ? 'BURIED' : 'KILLED'} · ${p.buried} PTS${p.loot.length ? ` · ${p.loot.length} LOOT` : ''}`);
      if (c !== v.c) { v.c = c; if (c) { v.im.setTexture('cards', this.frame(c)).setAlpha(1); this.tweens.add({ targets: v.im, scaleX: { from: 0, to: v.cardW / 200 }, scaleY: v.cardH / 350, duration: 220, ease: 'Back.easeOut' }); } else v.im.setTexture('backs', 0).setAlpha(0.13); }
      v.ring.clear();
      if (duels.some(g => g.some(p2 => p2.id === p.id))) { v.ring.lineStyle(3, 0xd56555); v.ring.strokeRoundedRect(v.x - v.cardW / 2 - 4, v.y - v.cardH / 2 - 4, v.cardW + 8, v.cardH + 8, 4); }
      if (p.status === 'dead') v.im.setAlpha(0.28);
    }
    this.drawEmpire();
  }
  drawEmpire() {
    const { width: w, height: h } = this.scale.gameSize;
    if (this.empireKey !== JSON.stringify(this.engine.empire)) {
      this.empireKey = JSON.stringify(this.engine.empire);
      for (const im of this.empireImages) im.destroy(); this.empireImages = [];
      Object.values(this.engine.empire).flat().forEach((c, i, a) => {
        const im = this.add.image(w / 2 + (i - (a.length - 1) / 2) * 44, h * 0.35, 'cards', this.frame(c)).setDisplaySize(39, 68); this.gameRoot.add(im); this.empireImages.push(im);
      });
    }
  }
  winners() {
    const max = Math.max(...this.engine.players.map(p => p.buried));
    return `${this.engine.players.filter(p => p.buried === max).map(p => p.name).join(' & ')} WIN${this.engine.players.filter(p => p.buried === max).length > 1 ? '' : 'S'} · ${max} TREASURE`;
  }
  update(now) {
    if (!this.engine) return;
    if (this.hosting) {
      this.engine.update(now);
      if (this.link && now >= (this.nextBroadcast || 0)) { this.broadcast(); this.nextBroadcast = now + 100; }
    }
    this.refresh(now);
    const latest = this.engine.logs[0] || '';
    if (latest !== this.lastLog) {
      if (latest.startsWith('BANG')) haptic('duel'); else if (latest.includes('buries') || latest.startsWith('Seven')) haptic('bury'); else haptic('tick');
      this.lastLog = latest;
    }
  }
  action(action, target) {
    if (!this.engine) return;
    if (action === 'next' && this.engine.phase === 'gameover') { this.leave(); return; }
    if (this.hosting) this.engine.act(this.localId, action, target);
    else this.link?.send(0, { type: 'action', action, target });
    this.refresh(performance.now());
  }
  flip() { this.action(this.engine?.phase === 'solo' ? 'solo' : 'flip'); }
  broadcast() { if (!this.link) return; for (const id of this.link.peers.keys()) this.link.send(id, { type: 'state', state: this.engine.snapshot(id) }); }
  hostRoom() {
    this.roomDialog('Create a crew', 'Your captain name', async name => {
      this.hosting = true; this.localId = 0;
      this.link = new SeaLink((m, id) => this.onNet(m, id), status => this.netStatus(status));
      const code = await this.link.createHost();
      const root = overlay(`<div class="sea-dialog"><h2>Invite your crew</h2><p>Send this offer to one captain. Paste their answer below. Keep this window open while connecting.</p><textarea class="sea-field" readonly rows="5">${code}</textarea><button class="sea-button" data-copy>Copy offer</button><div class="answer"></div></div>`);
      root.querySelector('[data-copy]').onclick = () => navigator.clipboard?.writeText(code);
      const answer = field(root.querySelector('.answer'), 'Captain’s answer code', '', true);
      dialogButton(root.querySelector('.answer'), 'Connect captain', true).onclick = async () => {
        try { await this.link.hostAnswer(answer.value); root.remove(); this.showLobby(name); } catch { answer.style.borderColor = '#d56555'; }
      };
    });
  }
  showLobby(name) {
    const root = overlay(`<div class="sea-dialog"><h2>Your crew</h2><p>Captains: <b>${this.escape(name)}</b><span class="crew-list"></span></p><p>Add another captain, or set sail. Empty seats become bots.</p><div class="actions"></div></div>`);
    this.lobbyRoot = root; this.lobbyName = name;
    const update = () => { root.querySelector('.crew-list').textContent = [...this.link.peers.values()].map(p => `, ${p.name}`).join(''); };
    this.lobbyUpdate = update; update();
    dialogButton(root.querySelector('.actions'), 'Add captain').onclick = async () => {
      root.remove(); const code = await this.link.createHost(); this.hostRoomCode(code, name);
    };
    dialogButton(root.querySelector('.actions'), 'Set sail', true).onclick = () => {
      root.remove(); const names = [name, ...[...this.link.peers.values()].map(p => p.name)];
      const humanCount = names.length;
      while (names.length < 4) names.push('§' + ['Anne', 'Black Sam', 'Mary', 'Morgan'][names.length - 1]);
      this.engine = new SevenSeas(names);
      this.engine.players.forEach(p => { p.bot = p.id >= humanCount; if (p.name.startsWith('§')) p.name = p.name.slice(1); }); this.enterGame(); this.engine.begin(performance.now()); this.broadcast();
    };
  }
  hostRoomCode(code, name) {
    const root = overlay(`<div class="sea-dialog"><h2>Another invite</h2><textarea class="sea-field" rows="5" readonly>${code}</textarea><div class="answer"></div></div>`);
    const answer = field(root.querySelector('.answer'), 'Captain’s answer code', '', true);
    dialogButton(root.querySelector('.answer'), 'Connect', true).onclick = async () => { await this.link.hostAnswer(answer.value); root.remove(); this.showLobby(name); };
  }
  joinRoom() {
    this.roomDialog('Join a crew', 'Your captain name', async name => {
      const root = overlay(`<div class="sea-dialog"><h2>Join the voyage</h2><p>Paste the host’s invite offer.</p><div class="offer"></div><div class="answer"></div></div>`);
      const offer = field(root.querySelector('.offer'), 'Invite offer', '', true);
      dialogButton(root.querySelector('.offer'), 'Create answer', true).onclick = async () => {
        try {
          this.hosting = false; this.link = new SeaLink((m, id) => this.onNet(m, id), s => this.netStatus(s));
          const answerCode = await this.link.join(offer.value);
          root.querySelector('.answer').innerHTML = '<p>Send this answer back to the host. The game begins when they set sail.</p>';
          const answer = field(root.querySelector('.answer'), 'Your answer code', answerCode, true);
          dialogButton(root.querySelector('.answer'), 'Copy answer').onclick = () => navigator.clipboard?.writeText(answer.value);
          this.link.guest.addEventListener('open', () => this.link.send(0, { type: 'hello', name }));
        } catch { offer.style.borderColor = '#d56555'; }
      };
    });
  }
  onNet(m, id) {
    if (this.hosting) {
      if (m.type === 'hello') { const p = this.link.peers.get(id); if (p) p.name = String(m.name).slice(0, 20); this.lobbyUpdate?.(); }
      if (m.type === 'action' && this.engine) { const mapped = [...this.link.peers.keys()].indexOf(id) + 1; this.engine.act(mapped, m.action, m.target); this.broadcast(); }
    } else {
      if (m.type === 'welcome') this.localId = m.id;
      if (m.type === 'state') { const first = !this.engine; this.engine = this.hydrate(m.state); if (first) { document.querySelectorAll('.sea-overlay').forEach(e => e.remove()); this.enterGame(); } }
    }
  }
  hydrate(s) {
    const e = Object.create(SevenSeas.prototype); Object.assign(e, s);
    e.players = s.players.map(p => ({ ...p })); return e;
  }
  netStatus(status) { if (status === 'failed' || status === 'closed') this.toast('Connection lost. Return to the harbor and reconnect.'); }
  roomDialog(title, label, next) {
    const root = overlay(`<div class="sea-dialog"><h2>${title}</h2><div class="form"></div></div>`);
    const input = field(root.querySelector('.form'), label, 'Captain');
    dialogButton(root.querySelector('.form'), 'Continue', true).onclick = () => { const name = input.value.trim() || 'Captain'; root.remove(); next(name); };
  }
  toast(message) { const root = overlay(`<div class="sea-dialog"><h2>Ship’s notice</h2><p>${message}</p><button class="sea-button primary" data-close>Understood</button></div>`); return root; }
  rules() {
    overlay(`<div class="sea-dialog rules"><h2>The Pirate’s Code</h2><div class="rules-scroll"><h3>The voyage</h3><p>Seven rounds, or until the deck runs dry. Aces are worth 15; number cards keep their value. Face cards belong to the empire. Highest buried treasure wins; ties are shared.</p><h3>Draw & escape</h3><p>On your turn, draw into your loot. A seven-second grace follows. Bow out before it ends to bury your loot safely. If you stay in when seven is called, your loot is buried too. An empty loot pile means you are sailing until your next draw.</p><h3>Duels</h3><p>When two top loot cards have the same value, tap that rival to fire. First shot takes all their loot and kills them for the round. A false shot costs you your top card. Buried captains can still shoot — and can still be shot once.</p><h3>Empire cards</h3><p>Jacks, queens and kings go to the empire row. Draw one and steal a rival’s top loot card. A second face card of the same rank arrests everyone: all loose loot is discarded and the round ends.</p><h3>Controls</h3><p>Space draws. B bows out. Tap or click a rival to steal or fire. N starts the next round. Escape opens this code. Every action also has an on-screen control.</p><h3>Multiplayer</h3><p>Rooms use direct WebRTC connections and public STUN. Exchange the long invite and answer codes in any messenger. The host resolves shots using arrival order; network latency matters, just as nerve does at the table.</p></div><button class="sea-button primary" data-close>Back to the sea</button></div>`);
  }
  escape(s) { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }
  leave() {
    this.link?.close(); this.link = null; this.engine = null; this.gameRoot?.destroy(true); this.gameRoot = null;
    this.makeMenu();
  }
  get touch() { return window.matchMedia('(any-pointer: coarse)').matches; }
}
