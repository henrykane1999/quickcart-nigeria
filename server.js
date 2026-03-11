const express = require('express');
const path = require('path');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// ── Middleware ──────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve all static HTML/CSS/JS files from root
app.use(express.static(path.join(__dirname, 'public')));

// ── API: Proxy Claude AI (keeps API key server-side) ────────
app.post('/api/chat', async (req, res) => {
  const { messages, systemPrompt } = req.body;
  const apiKey = process.env.CLAUDE_API_KEY;

  if (!apiKey) {
    return res.status(500).json({ error: 'AI not configured. Add CLAUDE_API_KEY.' });
  }

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 400,
        system: systemPrompt || 'You are QuickCart AI, a Nigerian deal-finding assistant.',
        messages: messages || []
      })
    });

    const data = await response.json();
    if (data.error) return res.status(400).json({ error: data.error.message });
    res.json({ reply: data.content?.[0]?.text || 'No response.' });
  } catch (err) {
    console.error('Claude API error:', err);
    res.status(500).json({ error: 'AI request failed.' });
  }
});

// ── API: AI Auto-Listing (keeps API key server-side) ────────
app.post('/api/ai-listing', async (req, res) => {
  const { product, store } = req.body;
  const apiKey = process.env.CLAUDE_API_KEY;

  if (!apiKey) {
    return res.status(500).json({ error: 'AI not configured.' });
  }

  const prompt = `You are a Nigerian e-commerce product data expert. Given this product: "${product}", generate a complete deal listing for the Nigerian market.

Return ONLY valid JSON (no markdown, no preamble) with these exact fields:
{
  "name": "full product name",
  "brand": "brand name",
  "category": "one of: Smartphones/Laptops/Gaming/Electronics/Accessories/Appliances/Fashion",
  "price": estimated_NGN_price_as_number,
  "originalPrice": slightly_higher_NGN_price_as_number,
  "store": "${store || 'Jumia'}",
  "storeUrl": "best relevant store URL",
  "tag": "one of: HOT/NEW/SALE/LIMITED or empty string",
  "quantity": estimated_stock_number,
  "description": "2 sentence product description",
  "keySpecs": ["spec1","spec2","spec3"]
}
Base prices on current Nigerian market rates (USD to NGN ~1600).`;

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 600,
        messages: [{ role: 'user', content: prompt }]
      })
    });

    const data = await response.json();
    const text = data.content?.[0]?.text || '';
    const clean = text.replace(/```json|```/g, '').trim();
    const listing = JSON.parse(clean);
    res.json({ listing });
  } catch (err) {
    console.error('AI listing error:', err);
    res.status(500).json({ error: 'Failed to generate listing.' });
  }
});

// ── API: Send Price Alert Email (via Brevo free SMTP) ───────
app.post('/api/send-alert', async (req, res) => {
  // Placeholder — connect Brevo/SendGrid if needed
  res.json({ ok: true, message: 'Alert registered.' });
});

// ── Health check ────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'QuickCart Nigeria',
    version: '2.0.0',
    timestamp: new Date().toISOString()
  });
});

// ── Catch-all: serve index.html for all other routes ────────
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ── Start ───────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`✅ QuickCart running on http://localhost:${PORT}`);
});
