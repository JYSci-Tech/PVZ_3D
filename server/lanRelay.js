import os from 'node:os';
import { WebSocketServer } from 'ws';

/**
 * Returns non-internal IPv4 addresses on this machine for LAN sharing
 */
export function getLanAddresses() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      const isV4 = net.family === 'IPv4' || net.family === 4;
      if (isV4 && !net.internal) {
        ips.push(net.address);
      }
    }
  }
  return ips;
}

function makeRoomCode(existing) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 50; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    if (!existing.has(code)) return code;
  }
  return String(Math.floor(1000 + Math.random() * 9000));
}

function safeSend(ws, obj) {
  if (ws && ws.readyState === 1) {
    ws.send(JSON.stringify(obj));
  }
}

/**
 * Vite plugin attaching a lightweight LAN WebSocket room & relay server at `/ws`
 * and LAN discovery endpoint at `/api/lan-info` on the SAME port (zero extra ports needed!).
 */
export function lanMultiplayerPlugin() {
  const rooms = new Map(); // code -> { code, host, guest, hostName, guestName, gameMode, difficulty, startStage, started }

  function getPublicRoomList() {
    const list = [];
    for (const r of rooms.values()) {
      list.push({
        code: r.code,
        hostName: r.hostName,
        guestName: r.guestName,
        gameMode: r.gameMode,
        difficulty: r.difficulty,
        startStage: r.startStage,
        players: r.guest ? 2 : 1,
        maxPlayers: 2,
        started: r.started,
      });
    }
    return list;
  }

  function leaveCurrentRoom(ws) {
    const code = ws._roomCode;
    if (!code) return;
    const room = rooms.get(code);
    ws._roomCode = null;
    ws._role = null;
    if (!room) return;

    if (room.host === ws) {
      if (room.guest) {
        room.guest._roomCode = null;
        room.guest._role = null;
        safeSend(room.guest, { type: 'room_closed', reason: '房主已离开房间' });
      }
      rooms.delete(code);
    } else if (room.guest === ws) {
      room.guest = null;
      room.guestName = null;
      safeSend(room.host, { type: 'peer_left', reason: '右侧机枪手（2P）已断开连接' });
    }
  }

  function attachToServer(httpServer, middlewares, getPort) {
    // 1. REST endpoint returning local LAN IPs + active joinable rooms
    middlewares.use('/api/lan-info', (req, res, next) => {
      if (req.method !== 'GET') return next();
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Cache-Control', 'no-store');
      res.end(
        JSON.stringify({
          ips: getLanAddresses(),
          port: getPort(),
          rooms: getPublicRoomList(),
        })
      );
    });

    // 2. WebSocketServer mounted strictly on `/ws` so Vite HMR WebSocket stays completely untouched!
    const wss = new WebSocketServer({ noServer: true });

    httpServer.on('upgrade', (req, socket, head) => {
      const urlPath = (req.url || '').split('?')[0];
      if (urlPath !== '/ws') return;
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    });

    wss.on('connection', (ws) => {
      ws._roomCode = null;
      ws._role = null;

      ws.on('message', (raw) => {
        let msg;
        try {
          msg = JSON.parse(raw.toString());
        } catch {
          return;
        }

        const type = msg.type;

        if (type === 'create_room') {
          leaveCurrentRoom(ws);
          const code = makeRoomCode(rooms);
          const room = {
            code,
            host: ws,
            guest: null,
            hostName: String(msg.playerName || '1P 左炮手').slice(0, 16),
            guestName: null,
            gameMode: msg.gameMode === 'endless' ? 'endless' : 'campaign',
            difficulty: ['easy', 'normal', 'hard', 'hell'].includes(msg.difficulty) ? msg.difficulty : 'normal',
            startStage: Math.max(1, Math.min(5, Number(msg.startStage) || 1)),
            started: false,
          };
          rooms.set(code, room);
          ws._roomCode = code;
          ws._role = 'host';
          safeSend(ws, {
            type: 'room_created',
            code,
            role: 'host',
            slot: 0,
            room: {
              code: room.code,
              hostName: room.hostName,
              guestName: room.guestName,
              gameMode: room.gameMode,
              difficulty: room.difficulty,
              startStage: room.startStage,
            },
          });
          return;
        }

        if (type === 'join_room') {
          leaveCurrentRoom(ws);
          const code = String(msg.code || '').trim().toUpperCase();
          const room = rooms.get(code);
          if (!room) {
            safeSend(ws, { type: 'error', message: `未找到房间 ${code}` });
            return;
          }
          if (room.guest) {
            safeSend(ws, { type: 'error', message: `房间 ${code} 已满（2/2）` });
            return;
          }
          room.guest = ws;
          room.guestName = String(msg.playerName || '2P 右炮手').slice(0, 16);
          ws._roomCode = code;
          ws._role = 'guest';

          const roomSummary = {
            code: room.code,
            hostName: room.hostName,
            guestName: room.guestName,
            gameMode: room.gameMode,
            difficulty: room.difficulty,
            startStage: room.startStage,
            started: room.started,
          };
          safeSend(ws, {
            type: 'room_joined',
            code,
            role: 'guest',
            slot: 1,
            room: roomSummary,
          });
          safeSend(room.host, {
            type: 'peer_joined',
            guestName: room.guestName,
            room: roomSummary,
          });
          return;
        }

        if (type === 'leave_room') {
          leaveCurrentRoom(ws);
          return;
        }

        const room = ws._roomCode ? rooms.get(ws._roomCode) : null;
        if (!room) return;

        if (type === 'update_lobby' && ws === room.host) {
          if (msg.gameMode) room.gameMode = msg.gameMode;
          if (msg.difficulty) room.difficulty = msg.difficulty;
          if (msg.startStage) room.startStage = Math.max(1, Math.min(5, Number(msg.startStage) || 1));
          const summary = {
            code: room.code,
            hostName: room.hostName,
            guestName: room.guestName,
            gameMode: room.gameMode,
            difficulty: room.difficulty,
            startStage: room.startStage,
          };
          safeSend(room.guest, { type: 'lobby_updated', room: summary });
          return;
        }

        if (type === 'start_match' && ws === room.host) {
          room.started = true;
          if (msg.gameMode) room.gameMode = msg.gameMode;
          if (msg.difficulty) room.difficulty = msg.difficulty;
          if (msg.startStage) room.startStage = Math.max(1, Math.min(5, Number(msg.startStage) || 1));
          const payload = {
            type: 'match_started',
            gameMode: room.gameMode,
            difficulty: room.difficulty,
            startStage: room.startStage,
            hasGuest: Boolean(room.guest),
          };
          safeSend(room.host, payload);
          safeSend(room.guest, payload);
          return;
        }

        if (type === 'relay') {
          const target = ws === room.host ? room.guest : room.host;
          if (target) {
            safeSend(target, { type: 'relay', from: ws._role, payload: msg.payload });
          }
        }
      });

      ws.on('close', () => leaveCurrentRoom(ws));
      ws.on('error', () => leaveCurrentRoom(ws));
    });
  }

  return {
    name: 'pvz-lan-multiplayer',
    configureServer(server) {
      if (!server.httpServer) return;
      attachToServer(
        server.httpServer,
        server.middlewares,
        () => server.httpServer.address()?.port || server.config.server.port || 5173
      );
    },
    configurePreviewServer(server) {
      if (!server.httpServer) return;
      attachToServer(
        server.httpServer,
        server.middlewares,
        () => server.httpServer.address()?.port || 4173
      );
    },
  };
}
