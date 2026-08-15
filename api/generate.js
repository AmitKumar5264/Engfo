// api/generate.js — AI content generator using Google Gemini (free)
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  if (!process.env.GEMINI_API_KEY) {
    return res.status(500).json({ error: 'GEMINI_API_KEY not set in Vercel environment variables' });
  }

  const { type, topic, level = 'intermediate', count = 10 } = req.body;
  if (!type || !topic) return res.status(400).json({ error: 'type and topic required' });

  const prompt = type === 'vocab'
    ? `Generate ${count} English vocabulary flashcards about "${topic}" for ${level} level learners.
Return ONLY a valid JSON array, no markdown, no code fences, no explanation whatsoever:
[{"w":"Word","t":"Simple definition max 5 words","e":"Natural example sentence."}]
Return exactly ${count} items.`
    : `Generate ${count} English multiple choice questions about "${topic}" for ${level} level learners.
Return ONLY a valid JSON array, no markdown, no code fences, no explanation whatsoever:
[{"q":"Question text","o":["Option A","Option B","Option C","Option D"],"a":0}]
"a" is the 0-based index of the correct answer. Return exactly ${count} items.`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${process.env.GEMINI_API_KEY}`;

  // Retry up to 3 times with delay on rate limit
  async function callGemini(attempt = 1) {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.7, maxOutputTokens: 4000 }
      })
    });

    if (response.status === 429 && attempt < 3) {
      // Wait 5 seconds and retry
      await new Promise(r => setTimeout(r, 15000));
      return callGemini(attempt + 1);
    }

    return response;
  }

  try {
    const response = await callGemini();

    if (!response.ok) {
      const errText = await response.text();
      if (response.status === 429) {
        return res.status(429).json({ error: 'Rate limit reached. Please wait 60 seconds and try again.' });
      }
      return res.status(500).json({ error: 'Gemini API error ' + response.status, detail: errText });
    }

    const data = await response.json();
    const text = (data.candidates?.[0]?.content?.parts?.[0]?.text || '')
      .replace(/```json\n?/g, '')
      .replace(/```\n?/g, '')
      .trim();

    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch(e) {
      return res.status(500).json({ error: 'JSON parse failed', detail: e.message, raw: text.substring(0, 200) });
    }

    return res.status(200).json({ success: true, data: parsed });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}