export const SUITS = ['spades', 'hearts', 'clubs', 'diamonds'];
export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const GRACE_MS = 7000;
export const BOT_NAMES = ['Anne', 'Black Sam', 'Mary', 'Morgan', 'Rackham', 'Bonny', 'Vane'];
const FACE = { J: 11, Q: 12, K: 13 };

export function makeDeck(players) {
  const deck = [];
  for (const suit of SUITS) for (let i = 0; i < 13; i++) {
    const rank = RANKS[i];
    if ((players <= 3 && (rank === '2' || rank === '3')) || (players === 4 && rank === '2')) continue;
    deck.push({ id: `${rank}${suit[0]}`, rank, suit, value: rank === 'A' ? 15 : (FACE[rank] || +rank), empire: rank in FACE });
  }
  for (let i = deck.length - 1; i; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
export const cardName = c => `${c.rank}${{ spades: '♠', hearts: '♥', clubs: '♣', diamonds: '♦' }[c.suit]}`;
export const top = p => p.loot[p.loot.length - 1];
export const live = p => p.status === 'in' || p.status === 'out';
export const canAct = p => p.status === 'in' || (p.status === 'out' && !p.protected);

export class SevenSeas {
  constructor(names) {
    const humanCount = names.filter(n => !n.startsWith('§')).length;
    this.players = names.map((name, id) => ({ id, name: name.replace(/^§/, ''), bot: id >= humanCount, loot: [], buried: 0, status: 'in', protected: false }));
    this.round = 0; this.deck = []; this.discard = []; this.tracker = []; this.empire = {};
    this.active = 0; this.phase = 'idle'; this.deadline = 0; this.stealBy = null;
    this.logs = []; this.duelKey = ''; this.lastShot = null; this.ended = false;
    this.startRound();
  }
  attachDeck() {
    this.deck = makeDeck(this.players.length);
    if (this.deck.length) this.tracker.push(this.deck.pop());
  }
  say(text) { this.logs.unshift(text); this.logs.length = Math.min(this.logs.length, 18); }
  inRound() { return this.players.filter(live); }
  nextIn(from) { for (let n = 1; n <= this.players.length; n++) { const p = this.players[(from + n) % this.players.length]; if (p.status === 'in') return p; } return null; }
  startRound() {
    if (this.round >= 7 || this.ended) { this.phase = 'gameover'; this.ended = true; return; }
    this.round++; this.phase = 'ready'; this.active = (this.round - 1) % this.players.length;
    this.empire = {}; this.duelKey = ''; this.stealBy = null;
    if (!this.deck.length && this.round === 1) this.attachDeck();
    for (const p of this.players) { p.loot = []; p.status = 'in'; p.protected = false; }
    if (this.deck.length) { this.tracker.push(this.deck.pop()); this.say(`Round ${this.round}: a card burns onto the round tracker.`); }
  }
  begin(now) {
    if (this.phase !== 'ready') return;
    const a = this.players[this.active];
    if (!a || a.status !== 'in') { this.active = this.nextIn(this.active)?.id ?? 0; return; }
    this.phase = 'flip'; this.deadline = now + (a.bot ? 650 : 0);
  }
  flip(pid, now) {
    if (this.phase !== 'flip' || pid !== this.active || !this.deck.length) return;
    const p = this.players[pid], c = this.deck.pop();
    if (c.empire) {
      this.say(`${p.name} reveals ${cardName(c)}, an empire card.`);
      if (this.empire[c.rank]) { this.empire[c.rank].push(c); this.arrest(c.rank); return; }
      this.empire[c.rank] = [c];
      const targets = this.players.filter(q => q.id !== pid && live(q) && top(q));
      if (targets.length) { this.phase = 'steal'; this.stealBy = pid; this.deadline = now + (p.bot ? 550 : 12000); return; }
      this.say('No loot to steal.');
    } else { p.loot.push(c); this.say(`${p.name} draws ${cardName(c)}.`); }
    this.openGrace(now);
  }
  steal(pid, victim, now) {
    if (this.phase !== 'steal' || this.stealBy !== pid) return;
    const p = this.players[pid], q = this.players[victim];
    if (!q || q.id === pid || !live(q) || !top(q)) return;
    const c = q.loot.pop(); p.loot.unshift(c);
    this.say(`${p.name} steals ${cardName(c)} from the bottom of ${q.name}'s loot.`);
    if (q.status === 'in' && !q.loot.length) this.say(`${q.name} is sailing until their next turn.`);
    this.stealBy = null; this.openGrace(now);
  }
  duels() {
    const groups = {};
    for (const p of this.players.filter(canAct)) {
      const c = top(p); if (!c || c.empire) continue;
      (groups[c.value] ||= []).push(p);
    }
    return Object.values(groups).filter(g => g.length > 1);
  }
  openGrace(now) {
    const ins = this.players.filter(p => p.status === 'in');
    if (!ins.length) { this.endRound(); return; }
    if (ins.length === 1) {
      this.phase = 'solo'; this.soloCount = 0; this.soloDeadline = now + 1100;
      this.say(`${ins[0].name} is the last captain standing: up to seven pulls. Bow out or press on.`);
      return;
    }
    this.phase = 'grace'; this.deadline = now + GRACE_MS;
    this.lastShot = null;
    this.say(ins.length === 1 ? `${ins[0].name} is the last captain standing: seven pulls at most.` : 'Seven seconds. Shoot a matching value or bow out.');
  }
  shoot(pid, target, now) {
    if (this.phase !== 'grace') return;
    const p = this.players[pid], q = this.players[target];
    if (!p || !q || pid === target || !canAct(p) || !canAct(q)) return;
    if (this.lastShot && now - this.lastShot.time < 120 && this.lastShot.pid === target && this.lastShot.target === pid) {
      this.say('Simultaneous fire — the duel is a draw.'); this.lastShot = null; return;
    }
    const a = top(p), b = top(q);
    if (!a || !b || a.empire || a.value !== b.value) {
      if (a) { q.loot.push(p.loot.pop()); this.say(`False shot! ${p.name} gives ${q.name} a card in shame.`); }
      return;
    }
    const victims = this.players.filter(v => v.id !== pid && canAct(v) && top(v) && !top(v).empire && top(v).value === a.value);
    if (!victims.some(v => v.id === target)) return;
    const won = [];
    for (const v of victims) { won.push(...v.loot); v.loot = []; v.status = 'dead'; }
    p.loot.push(...won);
    this.lastShot = { pid, target, time: now };
    this.say(`BANG! ${p.name} shoots first and takes ${won.length} loot card${won.length === 1 ? '' : 's'}.`);
    this.deadline = now + GRACE_MS;
    if (this.players.filter(p2 => p2.status === 'in').length === 0) this.endRound();
  }
  bow(pid) {
    const p = this.players[pid];
    if (this.phase === 'grace' || this.phase === 'solo') {
      if (this.phase === 'grace') this.bow(pid);
      else { p.buried += p.loot.reduce((n, c) => n + c.value, 0); p.loot = []; p.status = 'out'; this.say(`${p.name} escapes with their treasure.`); this.endRound(); }
      return;
    }
    if (this.phase !== 'solo' || !p || p.status !== 'in') return;
    p.buried += p.loot.reduce((n, c) => n + c.value, 0); p.loot = []; p.status = 'out';
    this.say(`${p.name} escapes with their treasure.`); this.endRound();
  }
  soloDraw(now) {
    if (this.phase !== 'solo') return;
    const p = this.players.find(p => p.status === 'in'); if (!p) { this.endRound(); return; }
    if (!this.deck.length) { this.bow(p.id); return; }
    const c = this.deck.pop();
    if (c.empire) {
      if (this.empire[c.rank]) { this.empire[c.rank].push(c); this.arrest(c.rank); return; }
      this.empire[c.rank] = [c]; this.say(`${p.name} reveals ${cardName(c)} and risks the empire.`);
    } else { p.loot.push(c); this.say(`${p.name} draws ${cardName(c)}.`); }
    this.soloCount++; this.soloDeadline = now + 1100;
    if (this.soloCount >= 7) { this.say('Seven pulls. The last captain must bow out.'); this.bow(p.id); }
  }
  arrest(rank) {
    const pair = this.empire[rank];
    this.tracker[this.tracker.length - 1] = pair[0]; this.discard.push(pair[1]);
    for (const cards of Object.values(this.empire)) for (const c of cards) if (!pair.includes(c)) this.discard.push(c);
    for (const p of this.players) { this.discard.push(...p.loot); p.loot = []; p.status = 'out'; }
    this.say(`ARREST! The second ${rank} ends the round. Every loose loot card is lost.`);
    this.endRound();
  }
  endRound() {
    this.phase = 'between'; this.deadline = 0;
    if (!this.deck.length || this.round >= 7) { this.phase = 'gameover'; this.ended = true; this.say('The voyage is over. Buried treasure decides the victors.'); }
    else this.say(`Round ${this.round} is over.`);
  }
  update(now) {
    if (this.phase === 'ready') { this.begin(now); return; }
    if (this.phase === 'flip') {
      const p = this.players[this.active];
      if (p.bot && now >= this.deadline) this.flip(p.id, now);
      return;
    }
    if (this.phase === 'steal') {
      const p = this.players[this.stealBy];
      if (p.bot && now >= this.deadline) {
        const targets = this.players.filter(q => q.id !== p.id && live(q) && top(q));
        if (targets.length) targets.sort((a, b) => (top(b).value - top(a).value));
        this.steal(p.id, targets[0].id, now);
      }
      return;
    }
    if (this.phase === 'solo') {
      const p = this.players.find(p => p.status === 'in');
      if (p && now >= this.soloDeadline && (p.bot || this.soloCount > 0)) this.soloDraw(now);
      return;
    }
    if (this.phase !== 'grace') return;
    if (now >= this.deadline) {
      if (!this.deck.length) {
        for (const p of this.players.filter(p => p.status === 'in')) {
          const score = p.loot.reduce((n, c) => n + c.value, 0); p.buried += score; p.loot = []; p.status = 'out';
        }
        this.say('The final card is resolved. Every captain buries their loot.');
        this.endRound(); return;
      }
      this.phase = 'flip'; this.active = this.nextIn(this.active)?.id ?? this.active;
      this.say(`Seven! ${this.players[this.active].name} takes the draw.`);
      this.deadline = now + (this.players[this.active].bot ? 650 : 0);
      return;
    }
    for (const p of this.players) {
      if (!p.bot) continue;
      if (p.status === 'in') {
        const groups = this.duels();
        for (const group of groups) if (group.some(q => q.id === p.id) && Math.random() < 0.035) {
          const q = group.find(q => q.id !== p.id && q.status !== 'out'); if (q) { this.shoot(p.id, q.id, now); break; }
        }
        if (this.phase !== 'grace' || p.status !== 'in') continue;
        const value = p.loot.reduce((n, c) => n + c.value, 0);
        const risk = this.deck.length ? this.deck.filter(c => c.empire).length / this.deck.length : 0;
        const danger = Object.values(this.empire).length >= 2;
        if (value >= 12 && (Math.random() < 0.003 + value * 0.0006 + risk * 0.025 + (danger ? 0.025 : 0))) this.bow(p.id);
      } else if (p.status === 'out' && !p.protected) {
        for (const group of this.duels()) if (group.some(q => q.id === p.id) && Math.random() < 0.018) {
          const q = group.find(q => q.id !== p.id); if (q) this.shoot(p.id, q.id, now);
        }
      }
    }
    if (this.phase === 'grace' && this.players.filter(p => p.status === 'in').length === 1) this.openGrace(now);
  }
  act(pid, action, target, now = performance.now()) {
    if (this.ended) return;
    if (action === 'flip') this.flip(pid, now);
    else if (action === 'steal') this.steal(pid, target, now);
    else if (action === 'shoot') this.shoot(pid, target, now);
    else if (action === 'solo') this.soloDraw(now);
    else if (action === 'bow') this.bow(pid);
    else if (action === 'next' && this.phase === 'between') { this.startRound(); this.begin(now); }
  }
  snapshot(pid = 0) {
    return {
      round: this.round, deck: this.deck.length, active: this.active, phase: this.phase, deadline: this.deadline,
      stealBy: this.stealBy, empire: this.empire, tracker: this.tracker, logs: this.logs, ended: this.ended,
      soloCount: this.soloCount || 0, soloDeadline: this.soloDeadline || 0,
      players: this.players.map(p => ({ id: p.id, name: p.name, bot: p.bot, loot: p.loot, buried: p.buried, status: p.status, protected: p.protected })),
      you: pid
    };
  }
}
