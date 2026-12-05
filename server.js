const express = require('express');
const session = require('express-session');
const mineflayer = require('mineflayer');
const path = require('path');

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(session({
  secret: 'secret-key-123',
  resave: false,
  saveUninitialized: true
}));

// قاعدة بيانات مؤقتة للحسابات والبوتات النشطة (يفضل استبدالها بـ MongoDB أو SQLite لاحقاً)
const users = {};
const activeBots = {};

// توجيه الصفحات
app.get('/', (req, res) => {
  if (req.session.username) return res.sendFile(path.join(__dirname, 'dashboard.html'));
  res.sendFile(path.join(__dirname, 'login.html'));
});

// تسجيل حساب أو تسجيل الدخول
app.post('/auth', (req, res) => {
  const { username, password } = req.body;
  if (!users[username]) {
    users[username] = password; // إنشاء حساب جديد تلقائياً
  } else if (users[username] !== password) {
    return res.send('كلمة المرور غير صحيحة! <a href="/">رجوع</a>');
  }
  req.session.username = username;
  res.redirect('/');
});

// تشغيل البوت
app.post('/start-bot', (req, res) => {
  const user = req.session.username;
  if (!user) return res.status(401).json({ message: 'يجب تسجيل الدخول أولاً' });

  const { botName, host, port } = req.body;

  // إيقاف أي بوت سابق لنفس المستخدم
  if (activeBots[user]) {
    activeBots[user].end();
  }

  const bot = mineflayer.createBot({
    host: host,
    port: parseInt(port),
    username: botName,
    version: false,
    physicsEnabled: false
  });

  activeBots[user] = bot;

  bot.on('spawn', () => {
    setInterval(() => {
      if (bot.entity) {
        bot.swingArm('right');
        bot.setControlState('sneak', true);
        setTimeout(() => bot.setControlState('sneak', false), 500);
      }
    }, 10000);
  });

  bot.on('error', (err) => console.log(`خطأ لبوت ${user}:`, err.message));
  bot.on('end', () => delete activeBots[user]);

  res.json({ message: `تم إرسال البوت (${botName}) إلى السيرفر بنجاح!` });
});

// إيقاف البوت
app.post('/stop-bot', (req, res) => {
  const user = req.session.username;
  if (activeBots[user]) {
    activeBots[user].end();
    delete activeBots[user];
    return res.json({ message: 'تم إيقاف البوت بنجاح.' });
  }
  res.json({ message: 'لا يوجد بوت نشط حالياً.' });
});

app.listen(3000, () => console.log('الموقع يعمل على الرابط: http://localhost:3000'));
