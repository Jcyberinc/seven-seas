// Peer-to-peer rooms. The host is authoritative; manual SDP codes avoid a
// signalling server. Data is exchanged through public STUN + WebRTC only.
export class SeaLink {
  constructor(onMessage, onStatus) {
    this.onMessage = onMessage; this.onStatus = onStatus; this.host = false;
    this.peers = new Map(); this.nextId = 1; this.closed = false;
  }
  connection() {
    const pc = new RTCPeerConnection({ iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }] });
    pc.onconnectionstatechange = () => this.onStatus?.(pc.connectionState);
    return pc;
  }
  async wait(pc) {
    if (pc.iceGatheringState === 'complete') return;
    await new Promise(resolve => {
      const timer = setTimeout(resolve, 9000);
      pc.addEventListener('icegatheringstatechange', () => {
        if (pc.iceGatheringState === 'complete') { clearTimeout(timer); resolve(); }
      });
    });
  }
  async createHost() {
    this.host = true;
    const pc = this.connection(), dc = pc.createDataChannel('seven-seas');
    this.pending = { pc, dc };
    await pc.setLocalDescription(await pc.createOffer()); await this.wait(pc);
    return btoa(JSON.stringify(pc.localDescription));
  }
  async hostAnswer(code) {
    const { pc, dc } = this.pending;
    await pc.setRemoteDescription(JSON.parse(atob(code.trim())));
    const id = this.nextId++;
    this.peers.set(id, { pc, dc, name: `Captain ${id}` });
    dc.onopen = () => { this.onStatus?.('connected'); this.send(id, { type: 'welcome', id }); };
    dc.onmessage = e => this.onMessage?.(JSON.parse(e.data), id);
    dc.onclose = () => { this.peers.delete(id); this.onStatus?.('peer-left'); };
    this.pending = null; return id;
  }
  async join(code) {
    const pc = this.connection(); this.guestPC = pc;
    await pc.setRemoteDescription(JSON.parse(atob(code.trim())));
    pc.ondatachannel = e => {
      this.guest = e.channel;
      this.guest.onopen = () => this.onStatus?.('connected');
      this.guest.onmessage = e2 => this.onMessage?.(JSON.parse(e2.data), 0);
      this.guest.onclose = () => this.onStatus?.('closed');
    };
    await pc.setLocalDescription(await pc.createAnswer()); await this.wait(pc);
    return btoa(JSON.stringify(pc.localDescription));
  }
  send(id, message) {
    const dc = this.host ? this.peers.get(id)?.dc : this.guest;
    if (dc?.readyState === 'open') dc.send(JSON.stringify(message));
  }
  broadcast(message, except = -1) {
    if (!this.host) { this.send(0, message); return; }
    for (const [id, peer] of this.peers) if (id !== except && peer.dc.readyState === 'open') peer.dc.send(JSON.stringify(message));
  }
  close() {
    this.closed = true; this.pending?.pc.close(); this.guestPC?.close();
    for (const p of this.peers.values()) p.pc.close(); this.peers.clear();
  }
}
