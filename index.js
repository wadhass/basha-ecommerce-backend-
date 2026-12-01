require('dotenv').config();

const express      = require('express');
const mongoose     = require('mongoose');
const cors         = require('cors');
const cookieParser = require('cookie-parser');
const User         = require('./src/users/user.model');

const app = express();
const port = process.env.PORT || 3030;
const primaryMongoUrl = process.env.DB_URL;
const localMongoUrl = process.env.DB_URL_LOCAL || 'mongodb://127.0.0.1:27017/basha';
const adminEmail = process.env.ADMIN_EMAIL;
const adminPassword = process.env.ADMIN_PASSWORD;

if (!primaryMongoUrl && !localMongoUrl) {
  console.error('❌ No MongoDB connection string found in .env (DB_URL or DB_URL_LOCAL)');
  process.exit(1);
}

// ✅ CORS configuration
const allowedOrigins = [
  'http://localhost:5173',
  'https://bashs-ecommerce-frontend.vercel.app',
  ...(process.env.FRONTEND_URL ? process.env.FRONTEND_URL.split(',').map((url) => url.trim()) : []),
];

const corsOptions = {
  origin: function (origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error(`CORS policy does not allow origin ${origin}`));
    }
  },
  credentials: true,
};

// Middleware
app.use(cors(corsOptions));
app.options('*', cors(corsOptions));
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ limit: '25mb', extended: true }));
app.use(cookieParser());

// Routes
app.use('/api/auth',     require('./src/users/user.route'));
app.use('/api/products', require('./src/products/products.route'));
app.use('/api/reviews',  require('./src/reviews/reviews.router'));
app.use('/api/orders',   require('./src/orders/order.route'));
app.use('/api/contact',  require('./src/contact/contact.route'));

app.get('/', (req, res) => res.json({
  name: 'Basha E-Commerce API',
  status: 'running',
  version: '1.0.0',
}));
app.get('/health', (req, res) => res.status(200).json({ status: 'ok' }));

app.use((req, res) => {
  res.status(404).json({ message: 'API route not found' });
});

app.use((err, req, res, next) => {
  if (err?.message?.startsWith('CORS policy')) {
    return res.status(403).json({ message: err.message });
  }
  console.error('Unhandled API error:', err);
  res.status(500).json({ message: 'Internal server error' });
});

const createAdminUser = async () => {
  if (!adminEmail || !adminPassword) {
    console.log('ℹ️ Admin credentials not set in .env; skipping admin seed.');
    return;
  }

  try {
    let adminUser = await User.findOne({ email: adminEmail });
    if (!adminUser) {
      adminUser = new User({
        username: adminEmail.split('@')[0],
        email: adminEmail,
        password: adminPassword,
        role: 'admin',
      });
      await adminUser.save();
      console.log(` Admin account created: ${adminEmail}`);
      return;
    }

    let updated = false;
    if (adminUser.role !== 'admin') {
      adminUser.role = 'admin';
      updated = true;
    }
    const passwordMatches = await adminUser.comparePassword(adminPassword);
    if (!passwordMatches) {
      adminUser.password = adminPassword;
      updated = true;
    }
    if (updated) {
      await adminUser.save();
      console.log(` Admin account updated: ${adminEmail}`);
    } else {
      console.log(` Admin account already exists: ${adminEmail}`);
    }
  } catch (error) {
    console.error(' Failed to create or update admin account:', error);
  }
};

const connectToMongo = async () => {
  try {
    await mongoose.connect(primaryMongoUrl || localMongoUrl, {
      serverSelectionTimeoutMS: 10000,
      family: 4,
    });
    console.log(' MongoDB connected');
  } catch (primaryErr) {
    console.error(' Primary DB connection failed:', primaryErr.message);

    if (primaryMongoUrl && localMongoUrl && primaryMongoUrl !== localMongoUrl) {
      console.log('➡️ Attempting fallback to local MongoDB...');
      try {
        await mongoose.connect(localMongoUrl, {
          serverSelectionTimeoutMS: 10000,
          family: 4,
        });
        console.log(' Local MongoDB connected');
        return;
      } catch (localErr) {
        console.error(' Local DB connection failed:', localErr.message);
      }
    }
    throw primaryErr;
  }
};

// Connect to MongoDB and start the server
connectToMongo()
  .then(async () => {
    await createAdminUser();
    app.listen(port, () => console.log(`🚀 Server listening on port ${port}`));
  })
  .catch((err) => {
    console.error('❌ DB connection error:', err);
    console.error('🔧 MongoDB Atlas access issue: add your current IP to the Atlas IP access list / whitelist.');
    process.exit(1);
  });
