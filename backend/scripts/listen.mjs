import { io } from 'socket.io-client';

const url = 'http://127.0.0.1:3000';
const socket = io(url, { transports: ['websocket'], autoConnect: false });
let version = 0;
let generation = 0;

async function load(reason, minimum = 0) {
  const connection = generation;
  try {
    const response = await fetch(url + '/api/v1/auctions/2027/snapshot/stored', {
      redirect: 'error', signal: AbortSignal.timeout(5000)
    });
    const body = await response.json();
    if (connection !== generation) return;
    if (response.status === 404 && body.error?.code === 'NO_SAVED_SNAPSHOT') {
      if (!version) console.log('Waiting for a saved simulation snapshot.');
      return;
    }
    if (!response.ok) throw Error(body.error?.code ?? 'Read failed');
    const s = body.snapshot;
    if (s.source !== 'synthetic' || s.season !== 2027 || !s.scenario?.startsWith('lot-')) {
      throw Error('Unexpected source');
    }
    if (s.version <= version) return;
    if (s.version < minimum) throw Error('Stored version is behind the notification');
    version = s.version;
    const sold = s.players.filter(p => p.status === 'SOLD').length;
    console.log(reason, 'version', version, s.scenario, sold, 'sold', s.auction.status);
  } catch (error) {
    if (connection === generation) console.error(error.message, 'Reconnect to reload the saved snapshot.');
  }
}
socket.on('connect', () => {
  generation++;
  console.log('Connected to the local simulation.');
  void load('Connected');
});
socket.on('auction:updated', notice => {
  if (notice.source === 'synthetic' && notice.season === 2027 && notice.version > version) {
    void load('Updated', notice.version);
  }
});
socket.on('disconnect', () => { generation++; console.log('Disconnected.'); });
socket.on('connect_error', error => console.error('Connection failed:', error.message));
socket.connect();
process.once('SIGINT', () => socket.close());
