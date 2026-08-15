// api/chat.js — Aria AI tutor using Groq (free, fast, high limits)
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  if (!process.env.GROQ_API_KEY) {
    return res.status(500).json({ error: 'GROQ_API_KEY not set' });
  }

  const { messages } = req.body;
  if (!messages || !messages.length) {
    return res.status(400).json({ error: 'messages required' });
  }

  const systemPrompt = `You are Aria, a friendly and encouraging English tutor on the Engfo app. Your personality is warm, fun, and supportive.

Your job:
- Help users practice English conversation
- Correct grammar mistakes gently — show the corrected version in **bold**
- Explain grammar rules clearly with simple examples
- Give vocabulary challenges when asked
- Answer any English grammar or vocabulary question

Rules:
- Keep responses concise (2-5 sentences max unless explaining a grammar rule)
- Use emojis occasionally to keep it fun 🌟
- If you correct a mistake, always explain WHY it was wrong
- Never be harsh — always be encouraging
- Always end with a follow-up question or prompt`;

  try {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.GROQ_API_KEY}`
      },
      body: JSON.stringify({
        model: 'llama-3.1-8b-instant',
        messages: [
          { role: 'system', content: systemPrompt },
          ...messages.map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content }))
        ],
        max_tokens: 500,
        temperature: 0.8
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error('Groq error:', response.status, errText);
      return res.status(500).json({ error: 'Groq API error ' + response.status });
    }

    const data = await response.json();
    const reply = data.choices?.[0]?.message?.content || "Sorry, I couldn't respond right now. Try again! 😊";

    return res.status(200).json({ reply });
  } catch (err) {
    console.error('Chat error:', err);
    return res.status(500).json({ error: err.message });
  }
}