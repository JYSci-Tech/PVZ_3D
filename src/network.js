/**
 * Lightweight LAN WebSocket Multiplayer Client
 * Connects over same-origin `/ws` so two devices on the same Wi-Fi/LAN (or two local tabs)
 * connect seamlessly with zero CORS or secondary port configuration.
 */
export class LanNetwork {
  constructor() {
    this.ws = null;
    this.connected = false;
    this.role = null;      // null (solo) | 'host' (1P Left) | 'guest' (2P Right)
    this.slot = -1;        // 0 = Left Pea, 1 = Right Pea
    this.roomCode = null;
    this.hasPeer = false;
    this.roomInfo = null;
    this.handlers = {};
  }

  on(event, fn) {
    this.handlers[event] = fn;
  }

  emit(event, data) {
    if (this.handlers[event]) this.handlers[event](data);
  }

  async fetchLanInfo() {
    try {
      const resp = await fetch('/api/lan-info', { cache: 'no-store' });
      if (!resp.ok) return { ips: [], port: window.location.port || 5173, rooms: [] };
      return await resp.json();
    } catch {
      return { ips: [], port: window.location.port || 5173, rooms: [] };
    }
  }

  ensureSocket() {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${proto}//${window.location.host}/ws`;
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.addEventListener('open', () => {
        this.connected = true;
        resolve();
      });

      ws.addEventListener('error', () => {
        if (!this.connected) reject(new Error('无法连接到局域网联机服务'));
      });

      ws.addEventListener('close', () => {
        this.connected = false;
        const wasInRoom = Boolean(this.roomCode);
        this.role = null;
        this.slot = -1;
        this.roomCode = null;
        this.hasPeer = false;
        this.roomInfo = null;
        if (wasInRoom) this.emit('disconnected', { reason: '与局域网房间断开连接' });
      });

      ws.addEventListener('message', (ev) => {
        let msg;
        try {
          msg = JSON.parse(ev.data);
        } catch {
          return;
        }
        this._handleMessage(msg);
      });
    });
  }

  _handleMessage(msg) {
    switch (msg.type) {
      case 'room_created':
        this.role = 'host';
        this.slot = 0;
        this.roomCode = msg.code;
        this.hasPeer = false;
        this.roomInfo = msg.room;
        this.emit('room_created', msg);
        break;
      case 'room_joined':
        this.role = 'guest';
        this.slot = 1;
        this.roomCode = msg.code;
        this.hasPeer = true;
        this.roomInfo = msg.room;
        this.emit('room_joined', msg);
        break;
      case 'peer_joined':
        this.hasPeer = true;
        this.roomInfo = msg.room;
        this.emit('peer_joined', msg);
        break;
      case 'peer_left':
        this.hasPeer = false;
        this.emit('peer_left', msg);
        break;
      case 'lobby_updated':
        this.roomInfo = msg.room;
        this.emit('lobby_updated', msg);
        break;
      case 'match_started':
        this.emit('match_started', msg);
        break;
      case 'room_closed':
        this.role = null;
        this.slot = -1;
        this.roomCode = null;
        this.hasPeer = false;
        this.roomInfo = null;
        this.emit('room_closed', msg);
        break;
      case 'relay':
        this.emit('relay', msg.payload);
        break;
      case 'error':
        this.emit('error', msg.message);
        break;
      default:
        break;
    }
  }

  _send(obj) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(obj));
    }
  }

  async createRoom({ playerName = '1P 左炮手', gameMode = 'campaign', difficulty = 'normal', startStage = 1 } = {}) {
    await this.ensureSocket();
    this._send({ type: 'create_room', playerName, gameMode, difficulty, startStage });
  }

  async joinRoom(code, playerName = '2P 右炮手') {
    await this.ensureSocket();
    this._send({ type: 'join_room', code, playerName });
  }

  leaveRoom() {
    if (this.roomCode) {
      this._send({ type: 'leave_room' });
    }
    this.role = null;
    this.slot = -1;
    this.roomCode = null;
    this.hasPeer = false;
    this.roomInfo = null;
  }

  updateLobby({ gameMode, difficulty, startStage }) {
    if (this.role !== 'host') return;
    this._send({ type: 'update_lobby', gameMode, difficulty, startStage });
  }

  startMatch({ gameMode, difficulty, startStage }) {
    if (this.role !== 'host') return;
    this._send({ type: 'start_match', gameMode, difficulty, startStage });
  }

  sendRelay(payload) {
    if (!this.roomCode) return;
    this._send({ type: 'relay', payload });
  }

  isMultiplayer() {
    return this.role === 'host' || this.role === 'guest';
  }

  isHost() {
    return this.role === 'host';
  }

  isGuest() {
    return this.role === 'guest';
  }
}
