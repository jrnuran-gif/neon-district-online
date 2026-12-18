const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });
app.use(express.static(path.join(__dirname, 'public')));
app.get('/health', (_req, res) => res.json({ ok: true, game: 'NEON DISTRICT ONLINE' }));
const rooms = new Map();
io.on('connection', socket => {
  socket.on('join-room', ({ room, name }) => {
    room = String(room || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 20);
    name = String(name || 'Oyuncu').trim().slice(0, 16) || 'Oyuncu';
    if (!room) return socket.emit('room-error', 'Geçerli bir oda kodu yaz.');
    if (socket.data.room) socket.leave(socket.data.room);
    socket.data.room = room; socket.data.name = name; socket.join(room);
    if (!rooms.has(room)) rooms.set(room, new Map());
    const members = rooms.get(room);
    const others = [...members.entries()].map(([id, data]) => ({ id, ...data }));
    socket.emit('room-joined', { id: socket.id, players: others });
    members.set(socket.id, { name, x: 0, y: 0, z: 0, rot: 0, inCar: false });
    socket.to(room).emit('player-joined', { id: socket.id, name });
  });
  socket.on('player-state', state => {
    const room = socket.data.room; if (!room || !rooms.has(room)) return;
    const clean = { name: socket.data.name, x: Number(state.x)||0, y: Number(state.y)||0, z: Number(state.z)||0, rot: Number(state.rot)||0, inCar: !!state.inCar };
    rooms.get(room).set(socket.id, clean);
    socket.to(room).volatile.emit('player-state', { id: socket.id, ...clean });
  });
  socket.on('disconnect', () => {
    const room = socket.data.room; if (!room || !rooms.has(room)) return;
    rooms.get(room).delete(socket.id); socket.to(room).emit('player-left', { id: socket.id });
    if (rooms.get(room).size === 0) rooms.delete(room);
  });
});
const port = process.env.PORT || 3000;
server.listen(port, '0.0.0.0', () => console.log(`NEON DISTRICT ONLINE listening on ${port}`));
