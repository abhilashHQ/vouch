import { createServer, type Server, type Socket } from 'node:net';

const INFO = 'redis_version:7.4.0\r\nloading:0\r\nmaxmemory_policy:noeviction\r\n';
const HELLO =
  '%3\r\n$6\r\nserver\r\n$5\r\nredis\r\n$7\r\nversion\r\n$5\r\n7.4.0\r\n$5\r\nproto\r\n:3\r\n';
const MISCONF =
  "-MISCONF Redis is configured to save RDB snapshots, but it's unable to persist\r\n";

/** Splits the complete commands off the front of `text`. */
function parse(text: string): { commands: string[][]; rest: string } {
  const commands: string[][] = [];
  let at = 0;
  while (text[at] === '*') {
    let end = text.indexOf('\r\n', at);
    if (end < 0) break;
    const count = Number(text.slice(at + 1, end));
    let next = end + 2;
    const args: string[] = [];
    while (args.length < count) {
      end = text.indexOf('\r\n', next);
      const size = Number(text.slice(next + 1, end));
      if (end < 0 || text.length < end + size + 4) return { commands, rest: text.slice(at) };
      args.push(text.slice(end + 2, end + 2 + size));
      next = end + size + 4;
    }
    commands.push(args);
    at = next;
  }
  return { commands, rest: text.slice(at) };
}

/** Enough of Redis for BullMQ to add a job, and to fail in the ways a real one does. */
export function fakeRedis() {
  const sockets = new Set<Socket>();
  let server: Server | undefined;
  let port = 0;
  const redis = {
    /** `full` refuses writes, `silent` accepts commands and never answers. */
    mode: 'ok' as 'ok' | 'full' | 'silent',
    adds: 0,
    url: () => `redis://127.0.0.1:${port}`,
    async start() {
      const listening = createServer((socket) => {
        sockets.add(socket);
        socket.on('close', () => sockets.delete(socket));
        socket.on('error', () => {});
        let pending = '';
        socket.on('data', (data) => {
          const { commands, rest } = parse(pending + data.toString('latin1'));
          pending = rest;
          for (const [name = ''] of commands) {
            const command = name.toLowerCase();
            const script = command === 'evalsha' || command === 'eval';
            if (script) redis.adds++;
            if (redis.mode === 'silent') continue;
            if (command === 'info') socket.write(`$${INFO.length}\r\n${INFO}\r\n`);
            else if (command === 'hello') socket.write(HELLO);
            else if (script) socket.write(redis.mode === 'full' ? MISCONF : '$3\r\njob\r\n');
            else socket.write('+OK\r\n');
          }
        });
      });
      server = listening;
      await new Promise<void>((resolve) => listening.listen(port, '127.0.0.1', resolve));
      port = (listening.address() as { port: number }).port;
    },
    async stop() {
      const stopping = server;
      server = undefined;
      if (!stopping) return;
      const closed = new Promise((resolve) => stopping.close(resolve));
      for (const socket of sockets) socket.destroy();
      await closed;
    },
  };
  return redis;
}
