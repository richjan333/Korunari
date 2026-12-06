#!/usr/bin/env python3
"""Server Korunářů: statické soubory hry + WebSocket místnosti pro multiplayer (až 4 hráči).

Jen standardní knihovna Pythonu, žádné závislosti.
Spuštění:  python3 server.py [port]      (výchozí port 18080)
"""
import asyncio, base64, hashlib, json, mimetypes, os, secrets, struct, sys, time
from urllib.parse import unquote, urlsplit

ROOT = os.path.dirname(os.path.abspath(__file__))
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else int(os.environ.get('PORT', 18080))
MAX_PLAYERS = 4
MAX_MSG = 64 * 1024
IDLE_TIMEOUT = 45          # s bez jediné zprávy = hráč odpojen
RELAY = {'st', 'say', 'ev'} # zprávy, které server jen přeposílá ostatním v místnosti
CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11'
mimetypes.add_type('application/manifest+json', '.webmanifest')
mimetypes.add_type('text/javascript', '.js')

rooms = {}  # kód -> {id: Player}


def log(*a):
    print(time.strftime('%H:%M:%S'), *a, flush=True)


class Player:
    def __init__(self, writer):
        self.w = writer
        self.id = secrets.token_hex(3)
        self.name = 'Hráč'
        self.slot = 0
        self.room = None
        self.lock = asyncio.Lock()

    def info(self):
        return {'id': self.id, 'name': self.name, 'slot': self.slot}

    async def send(self, obj):
        data = json.dumps(obj, ensure_ascii=False, separators=(',', ':')).encode()
        n = len(data)
        head = bytes([0x81]) + (bytes([n]) if n < 126 else
                                bytes([126]) + struct.pack('>H', n) if n < 65536 else
                                bytes([127]) + struct.pack('>Q', n))
        async with self.lock:
            try:
                self.w.write(head + data)
                await self.w.drain()
            except Exception:
                pass


async def broadcast(room, obj, skip=None):
    for p in list(rooms.get(room, {}).values()):
        if p is not skip:
            await p.send(obj)


def new_code():
    while True:
        c = ''.join(secrets.choice(CODE_CHARS) for _ in range(4))
        if c not in rooms:
            return c


async def read_frame(r):
    """Vrátí (opcode, payload). Fragmentované zprávy skládá dohromady."""
    buf, first_op = b'', None
    while True:
        b1, b2 = await r.readexactly(2)
        fin, op, masked, n = b1 & 0x80, b1 & 0x0F, b2 & 0x80, b2 & 0x7F
        if n == 126:
            n = struct.unpack('>H', await r.readexactly(2))[0]
        elif n == 127:
            n = struct.unpack('>Q', await r.readexactly(8))[0]
        if n > MAX_MSG or len(buf) + n > MAX_MSG:
            raise ValueError('zpráva je moc velká')
        mask = await r.readexactly(4) if masked else b'\0\0\0\0'
        data = bytearray(await r.readexactly(n))
        for i in range(n):
            data[i] ^= mask[i & 3]
        if op >= 8:  # řídicí rámce chodí i uprostřed fragmentované zprávy
            return op, bytes(data)
        if first_op is None:
            first_op = op
        buf += data
        if fin:
            return first_op, buf


async def ws_session(r, w, key):
    acc = base64.b64encode(hashlib.sha1((key + WS_GUID).encode()).digest()).decode()
    w.write(('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n'
             'Sec-WebSocket-Accept: ' + acc + '\r\n\r\n').encode())
    await w.drain()
    p = Player(w)
    try:
        while True:
            op, data = await asyncio.wait_for(read_frame(r), IDLE_TIMEOUT)
            if op == 8:
                break
            if op == 9:
                async with p.lock:
                    w.write(bytes([0x8A, len(data)]) + data)
                continue
            if op != 1:
                continue
            try:
                m = json.loads(data)
                t = m.get('t')
            except Exception:
                continue
            if t == 'hello' and p.room is None:
                p.name = str(m.get('name') or 'Hráč')[:20]
                code = str(m.get('room') or '').upper().strip()
                if code:
                    if code not in rooms:
                        await p.send({'t': 'error', 'msg': 'Místnost ' + code + ' neexistuje.'})
                        continue
                    if len(rooms[code]) >= MAX_PLAYERS:
                        await p.send({'t': 'error', 'msg': 'Místnost ' + code + ' je plná (max ' + str(MAX_PLAYERS) + ').'})
                        continue
                else:
                    code = new_code()
                    rooms[code] = {}
                used = {q.slot for q in rooms[code].values()}
                p.slot = next(i for i in range(MAX_PLAYERS) if i not in used)
                p.room = code
                rooms[code][p.id] = p
                await p.send({'t': 'welcome', 'id': p.id, 'room': code, 'slot': p.slot,
                              'host': next(iter(rooms[code])),
                              'players': [q.info() for q in rooms[code].values() if q is not p]})
                await broadcast(code, {'t': 'join', 'p': p.info()}, skip=p)
                log('join', code, p.name, f'{len(rooms[code])}/{MAX_PLAYERS}')
            elif t in RELAY and p.room:
                if t == 'say':
                    m['txt'] = str(m.get('txt', ''))[:80]
                m['id'] = p.id
                if 'to' in m:  # zpráva jen pro jednoho hráče
                    to = rooms[p.room].get(str(m.pop('to')))
                    if to:
                        await to.send(m)
                else:
                    await broadcast(p.room, m, skip=p)
    except (asyncio.IncompleteReadError, asyncio.TimeoutError, ConnectionError, ValueError):
        pass
    finally:
        if p.room and p.room in rooms:
            rooms[p.room].pop(p.id, None)
            log('leave', p.room, p.name)
            if rooms[p.room]:
                await broadcast(p.room, {'t': 'leave', 'id': p.id,
                                         'host': next(iter(rooms[p.room]))})
            else:
                del rooms[p.room]
        try:
            w.close()
        except Exception:
            pass


async def serve_file(w, method, path):
    rel = unquote(urlsplit(path).path).lstrip('/') or 'index.html'
    full = os.path.realpath(os.path.join(ROOT, rel))
    if os.path.isdir(full):
        full = os.path.join(full, 'index.html')
    hidden = any(part.startswith('.') for part in rel.split('/'))
    if hidden or not full.startswith(ROOT + os.sep) or not os.path.isfile(full) or rel == 'server.py':
        body = b'404 Nenalezeno'
        w.write(b'HTTP/1.1 404 Not Found\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Length: '
                + str(len(body)).encode() + b'\r\nConnection: close\r\n\r\n' + body)
        return
    with open(full, 'rb') as f:
        body = f.read()
    ctype = mimetypes.guess_type(full)[0] or 'application/octet-stream'
    if ctype.startswith('text/') or ctype.endswith(('json', 'javascript')):
        ctype += '; charset=utf-8'
    w.write(('HTTP/1.1 200 OK\r\nContent-Type: ' + ctype + '\r\nContent-Length: ' + str(len(body)) +
             '\r\nCache-Control: no-cache\r\nConnection: close\r\n\r\n').encode())
    if method == 'GET':
        w.write(body)


async def handle(r, w):
    try:
        head = await asyncio.wait_for(r.readuntil(b'\r\n\r\n'), 10)
        lines = head.decode('latin-1').split('\r\n')
        method, path, _ = lines[0].split(' ', 2)
        hdr = {k.strip().lower(): v.strip() for k, v in (l.split(':', 1) for l in lines[1:] if ':' in l)}
        if urlsplit(path).path == '/ws' and hdr.get('upgrade', '').lower() == 'websocket':
            await ws_session(r, w, hdr.get('sec-websocket-key', ''))
            return
        if method not in ('GET', 'HEAD'):
            w.write(b'HTTP/1.1 405 Method Not Allowed\r\nContent-Length: 0\r\nConnection: close\r\n\r\n')
        else:
            await serve_file(w, method, path)
        await w.drain()
    except Exception:
        pass
    finally:
        try:
            w.close()
        except Exception:
            pass


async def main():
    srv = await asyncio.start_server(handle, '0.0.0.0', PORT)
    log(f'Korunáři běží na http://0.0.0.0:{PORT}/ (multiplayer na /ws)')
    async with srv:
        await srv.serve_forever()


if __name__ == '__main__':
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        pass
