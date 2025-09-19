// server.js (ESM)
import express from "express";
import multer from "multer";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenerativeAI } from "@google/generative-ai";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const upload = multer({ storage: multer.memoryStorage() });

// สร้าง client ของ Google Generative AI (ใช้ API key จาก .env)
if (!process.env.GEMINI_API_KEY) {
  console.error("ERROR: GEMINI_API_KEY not found in .env");
  process.exit(1);
}
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// เสิร์ฟไฟล์ static ในโฟลเดอร์ public
app.use(express.static(path.join(__dirname, "public")));

// Endpoint รับรูปแล้วเรียก Gemini
app.post("/api/analyze", upload.single("image"), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "no image file" });

  try {
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

    // แปลงรูปเป็น base64
    const imageBase64 = req.file.buffer.toString("base64");
    const mimeType = req.file.mimetype;

    // Prompt ที่จะส่งให้โมเดล — กำหนดให้ตอบเป็น JSON
    const prompt = `นี่คือภาพอาหาร ช่วยบอกว่าเป็นอาหารอะไร และประมาณสารอาหารหลัก (พลังงาน kcal, โปรตีน g, คาร์บ g, ไขมัน g) 
ตอบในรูปแบบ JSON ดังนี้:
{
  "food": "ชื่ออาหาร เป็นภาษาไทย",
  "confidence": 0.0,
  "nutrition": {
    "calories_kcal": 0,
    "protein_g": 0,
    "carbs_g": 0,
    "fat_g": 0
  },
  "notes": "ข้อความอธิบายสั้นๆ ถ้าจำเป็น"
}
ถ้าตอบไม่ได้ ให้เติมค่า null หรือข้อความอธิบาย
`;

    const result = await model.generateContent([
      {
        inlineData: {
          data: imageBase64,
          mimeType
        }
      },
      {
        text: prompt
      }
    ]);

    // result.response.text() เป็นวิธีดึงข้อความจาก response (await)
    const outputText = result?.response?.text ? await result.response.text() : JSON.stringify(result);

    // ส่งกลับ client
    res.json({ output: outputText });

  } catch (err) {
    console.error("AI error:", err);
    res.status(500).json({ error: err.message || String(err) });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));
