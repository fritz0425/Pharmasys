require("dotenv").config();
const express = require("express");
const cors = require("cors");
const http = require("http");
const { Server } = require("socket.io");

require("./config/db");
const authRoutes = require("./routes/auth_routes");
const productRoutes = require("./routes/product_routes");
const securityLogRoutes = require("./routes/security_log_routes");
const sessionLogRoutes = require("./routes/session_log_routes");
const transactionRoutes = require("./routes/transaction_routes");
const transactionResetRoutes = require("./routes/transaction_reset_routes");
const transactionResetController = require("./controllers/transactionReset");
const userRoutes = require("./routes/user_routes");
const batchRoutes = require("./routes/batchRoutes");
const batchController = require("./controllers/batchController");
const Session = require("./model/sessionModel");
const logger = require("./utils/logger");
const cron = require("node-cron");

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use((req, res, next) => {
  logger.info('Incoming request', { method: req.method, url: req.url });
  next();
});

app.use("/api/v1", authRoutes);
app.use("/api/v1", productRoutes);
app.use("/api/v1", transactionRoutes);
app.use("/api/v1", transactionResetRoutes);
app.use("/api/v1", securityLogRoutes);
app.use("/api/v1", sessionLogRoutes);
app.use("/api/v1", userRoutes);
app.use("/api/v1", batchRoutes);

app.get("/", (req, res) => {
    res.send("API running...");
});

app.use((err, req, res, next) => {
    logger.error('Unhandled error', {
        message: err.message,
        stack: err.stack,
        url: req.url,
        method: req.method
    });
    res.status(500).json({
        status: "error",
        message: "An unexpected error occurred"
    });
});

// Socket.io connection handling
let currentCart = [];
let currentCheckout = {
  customerName: "Walk-in Customer",
  paymentAmount: "",
  discountType: "none",
  note: "",
  paymentMethod: "cash"
};

io.on("connection", (socket) => {
  logger.info(`Client connected: ${socket.id}`);
  console.log(`✅ Client connected: ${socket.id}`);

  // Send current cart and checkout data to new client
  socket.emit("cart-update", {
    transactionItems: currentCart,
    checkout: currentCheckout
  });
  console.log(`📦 Sent initial cart to ${socket.id}:`, { currentCart, currentCheckout });

  // Listen for cart update events from clients (staff POS)
  socket.on("update-cart", (data) => {
    currentCart = data.transactionItems;
    currentCheckout = data.checkout;
    logger.info("Cart updated");
    console.log("📦 Cart updated on server:", { currentCart, currentCheckout });
    // Broadcast to all connected clients
    io.emit("cart-update", {
      transactionItems: currentCart,
      checkout: currentCheckout
    });
    console.log("📤 Broadcasted cart update to all clients");
  });

  socket.on("disconnect", () => {
    logger.info(`Client disconnected: ${socket.id}`);
    console.log(`❌ Client disconnected: ${socket.id}`);
  });
});

const PORT = process.env.PORT || 3300;
server.listen(PORT, () => {
    logger.info(`Server is running on http://localhost:${PORT}`);
});

setInterval(async () => {
    try {
        await Session.deleteExpiredSessions();
    } catch (err) {
        logger.error('Session cleanup failed', { error: err.message });
    }
}, 1000 * 60 * 30);

cron.schedule('0 0 * * *', async () => {
    try {
        logger.info('Running automatic daily transaction reset...');
        await transactionResetController.automaticReset();
    } catch (err) {
        logger.error('Automatic daily transaction reset failed', { error: err.message });
    }
}, {
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone
});

// Check for expiring products every 4 hours
cron.schedule('0 */4 * * *', async () => {
    try {
        logger.info('Running expiration check...');
        await batchController.runExpirationCheck();
    } catch (err) {
        logger.error('Expiration check failed', { error: err.message });
    }
}, {
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone
});
