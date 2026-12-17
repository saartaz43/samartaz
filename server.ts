import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocketServer } from 'ws';
import { RoomManager } from './server/RoomManager.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface HuntServerHandle {
  server: http.Server;
  roomManager: RoomManager;
  port: number;
  close: () => Promise<void>;
}

export async function startHuntServer(options?: {
  port?: number;
  host?: string;
  enableVite?: boolean;
}): Promise<HuntServerHandle> {
  const port = options?.port ?? Number(process.env.PORT || 3000);
  const host = options?.host ?? '0.0.0.0';
  const isProd = process.env.NODE_ENV === 'production';
  const useVite = options?.enableVite ?? !isProd;

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json());

  const roomManager = new RoomManager();

  // REST room preview endpoint for invite links (/?room=CODE)
  app.get('/api/rooms/:roomId', (req, res) => {
    const preview = roomManager.getRoomPreview(req.params.roomId || '');
    if (!preview.ok) {
      res.status(404).json(preview);
      return;
    }
    res.json(preview);
  });

  // Serve /assets/* explicitly with strict media MIME types and clean 404 (never fall back to index.html)
  const ASSET_MIME_TYPES: Record<string, string> = {
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.mp3': 'audio/mpeg',
    '.mpeg': 'audio/mpeg',
    '.ogg': 'audio/ogg',
    '.wav': 'audio/wav',
    '.m4a': 'audio/mp4',
    '.mp4': 'video/mp4',
    '.webm': 'video/webm',
  };

  const assetsRoot = useVite
    ? path.resolve(__dirname, 'public', 'assets')
    : path.resolve(__dirname, 'dist', 'assets');

  app.use('/assets', express.static(assetsRoot, {
    fallthrough: true,
    setHeaders: (res, filePath) => {
      const ext = path.extname(filePath).toLowerCase();
      const mime = ASSET_MIME_TYPES[ext];
      if (mime) {
        res.setHeader('Content-Type', mime);
      }
      res.setHeader('Accept-Ranges', 'bytes');
    },
  }));

  app.use('/assets', (_req, res) => {
    res.status(404).type('text/plain').send('Asset not found');
  });

  if (useVite) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const urlPath = (request.url || '').split('?')[0];
    if (urlPath !== '/ws') {
      socket.destroy();
      return;
    }
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request);
    });
  });

  wss.on('connection', (ws) => {
    ws.on('message', (data) => {
      roomManager.handleMessage(ws, String(data));
    });
    ws.on('close', () => {
      roomManager.handleDisconnect(ws);
    });
    ws.on('error', () => {
      roomManager.handleDisconnect(ws);
    });
  });

  await new Promise<void>((resolve) => {
    server.listen(port, host, () => resolve());
  });

  const addr = server.address();
  const actualPort = typeof addr === 'object' && addr ? addr.port : port;

  return {
    server,
    roomManager,
    port: actualPort,
    close: async () => {
      roomManager.dispose();
      await new Promise<void>((resolve) => wss.close(() => resolve()));
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}

// Start directly when invoked as main entrypoint (`tsx server.ts` or `node server.ts`)
const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);
if (isMain) {
  startHuntServer()
    .then(({ port }) => {
      console.log(`THE HUNT server listening on http://0.0.0.0:${port}`);
    })
    .catch((err) => {
      console.error('Failed to start THE HUNT server:', err);
      process.exit(1);
    });
}
