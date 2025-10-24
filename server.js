import express from "express";
import bodyParser from "body-parser";
import crypto from "crypto";
import dotenv from "dotenv";
import mongoose from "mongoose";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const BOT_TOKEN = process.env.BOT_TOKEN;
const MONGO_URI = process.env.MONGO_URI;

// --- Подключаем MongoDB ---
mongoose.connect(MONGO_URI)
  .then(() => console.log("✅ MongoDB connected"))
  .catch((err) => console.error("❌ MongoDB connection error:", err));

// --- Модель игрока ---
const playerSchema = new mongoose.Schema({
  telegram_id: { type: Number, required: true, unique: true },
  name: { type: String, default: "Unknown" },
  score: { type: Number, default: 0 }
});

const Player = mongoose.model("Player", playerSchema);

app.use(bodyParser.json());
app.use(express.static("public"));

// --- Проверка подписи Telegram WebApp ---
function checkTelegramAuth(initData) {
  const urlParams = new URLSearchParams(initData);
  const hash = urlParams.get("hash");
  urlParams.delete("hash");

  const dataCheckString = [...urlParams.entries()]
    .map(([key, value]) => `${key}=${value}`)
    .sort()
    .join("\n");

  const secretKey = crypto.createHmac("sha256", "WebAppData").update(BOT_TOKEN).digest();
  const computedHash = crypto.createHmac("sha256", secretKey).update(dataCheckString).digest("hex");

  if (computedHash !== hash) return null;

  const userJSON = urlParams.get("user");
  if (!userJSON) return null;

  return JSON.parse(userJSON);
}

// --- Сохранение очков ---

/*
app.post("/api/score", async (req, res) => {
  const { initData, score } = req.body;
  if (!initData || typeof score !== "number") {
    return res.status(400).json({ ok: false, error: "Invalid data" });
  }

  const user = checkTelegramAuth(initData);
  if (!user) {
    return res.status(403).json({ ok: false, error: "Auth failed" });
  }

  try {
    const existing = await Player.findOne({ telegram_id: user.id });

    if (!existing) {
      await Player.create({
        telegram_id: user.id,
        name: user.first_name,
        score
      });
    } else if (score > existing.score) {
      existing.score = score;
      await existing.save();
    }

    return res.json({ ok: true, user });
  } catch (err) {
    console.error("Save error:", err);
    return res.status(500).json({ ok: false, error: "DB error" });
  }
});
*/

app.post("/api/score", async (req, res) => {
  console.log("📩 Получен запрос:", req.body);

  const { telegram_id, name, score } = req.body;
  if (!telegram_id) {
    return res.status(400).json({ error: "telegram_id отсутствует" });
  }

  try {
    const player = await Player.findOneAndUpdate(
      { telegram_id },
      { name },
      { $set: { score } },
      { upsert: true, new: true }
    );
console.log("✅ Сохранено1:", telegram_id);
console.log("✅ Сохранено2:", name);
console.log("✅ Сохранено3:", score);
    console.log("✅ Сохранено:", player);
    res.json({ success: true, player });
  } catch (err) {
    console.error("❌ Ошибка при сохранении:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});


// --- Таблица лидеров ---
app.get("/api/leaderboard", async (req, res) => {
  try {
    const top = await Player.find().sort({ score: -1 }).limit(10);
    res.json(top.map(p => ({ name: p.name, score: p.score })));
  } catch (err) {
    res.status(500).json({ ok: false, error: "DB error" });
  }
});

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
