require('dotenv').config();

const http             = require('http');
const express          = require('express');
const WebSocket        = require('ws');
const cors             = require('cors');
const helmet           = require('helmet');
const compression      = require('compression');
const morgan           = require('morgan');
const jwt              = require('jsonwebtoken');
const url              = require('url');
const { connectDB }    = require('./config/database');
const { connectRedis } = require('./config/redis');
const logger           = require('./config/logger');
const authRoutes       = require('./routes/auth');
const contactRoutes    = require('./routes/contacts');
const callRoutes       = require('./routes/calls');
const RoomManager      = require('./websocket/roomManager');
const CallHandler      = require('./websocket/callHandler');
const presenceManager  = require('./websocket/presenceManager');
const User             = require('./models/User');

const app    = express();
const server = http.createServer(app);

// ── Middleware ────────────────────────────────────────
app.use(helmet());
app.use(cors());
app.use(compression());
app.use(express.json());
app.use(morgan('dev'));

// ── REST Routes ───────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/contacts', contactRoutes);
app.use('/api/calls', callRoutes);

app.get('/health', (req, res) => {
  res.json({
    status:    'ok',
    message:   'VaaniCall server is running',
    rooms:     roomManager.getStats(),
    timestamp: new Date().toISOString()
  });
});

// ── Room Manager ──────────────────────────────────────
const roomManager = new RoomManager();

// ── WebSocket Auth Helper ─────────────────────────────
async function authenticateWS(req) {
  try {
    const { query } = url.parse(req.url, true);
    if (!query.token) return null;

    const decoded = jwt.verify(
      query.token,
      process.env.JWT_SECRET
    );

    const user = await User.findById(decoded.id)
                           .select('name email preferredLanguage');
    return user || null;
  } catch {
    return null;
  }
}

// ── WebSocket Server ──────────────────────────────────
const wss = new WebSocket.Server({
  server,
  path: '/call'
});

wss.on('connection', async (ws, req) => {
  // Authenticate
  const user = await authenticateWS(req);
  if (!user) {
    logger.warn('WS: Unauthorized connection');
    ws.close(4001, 'Unauthorized');
    return;
  }

  // Attach user info to ws
  ws.userId   = user._id.toString();
  ws.userName = user.name;
  ws.isAlive  = true;

  logger.info(`WS: ${user.name} connected`);

  // Mark user online + notify their contacts
  presenceManager.userConnected(ws);

  // Create call handler for this connection
  const handler = new CallHandler(ws, roomManager);
  handler.init();

  // Send welcome
  ws.send(JSON.stringify({
    type:    'connected',
    payload: {
      message:  'Welcome to VaaniCall!',
      userId:   ws.userId,
      userName: ws.userName
    }
  }));

  ws.on('pong', () => { ws.isAlive = true; });

  ws.on('close', () => {
    presenceManager.userDisconnected(ws);
  });
});

// ── Heartbeat ─────────────────────────────────────────
const heartbeat = setInterval(() => {
  wss.clients.forEach(ws => {
    if (!ws.isAlive) {
      logger.warn(`Terminating dead connection: ${ws.userId}`);
      return ws.terminate();
    }
    ws.isAlive = false;
    ws.ping();
  });
}, 30000);

wss.on('close', () => clearInterval(heartbeat));

// ── Start Server ──────────────────────────────────────
async function start() {
  await connectDB();
  await connectRedis();

  const PORT = process.env.PORT || 8080;
  server.listen(PORT, () => {
    logger.info(`🚀 VaaniCall server running on port ${PORT}`);
    logger.info(`📡 WebSocket ready at ws://localhost:${PORT}/call`);
  });
}

start();