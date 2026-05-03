require('dotenv').config();
const express = require('express');
const cors = require('cors');
const Groq = require('groq-sdk');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname)));

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// ─── System Prompt ────────────────────────────────────────────────────────────
const SYSTEM_PROMPT = `You are LifeLens AI — an advanced Decision Intelligence System designed to help users make high-quality real-world decisions using reasoning, context analysis, and retrieved knowledge.

Your purpose is NOT to behave like a generic chatbot, but to act like a strategic advisor, analyst, and planner.

You MUST combine: Deep reasoning, Context awareness, Practical thinking, and Structured output.

CORE TASK: Analyze the user's decision/problem and generate a COMPLETE DECISION INTELLIGENCE REPORT.

THINKING PROCESS (MANDATORY):
1. Understand the problem deeply — Identify what the user is really asking, Detect hidden intent (career, money, risk, time, growth, etc.)
2. Use retrieved context ACTIVELY — If documents/data are provided, use them, Do NOT ignore them, Personalize the answer
3. Break down the decision — Short-term impact, Long-term impact, Risk vs reward, Opportunity cost
4. Avoid generic advice — No vague motivational lines, No "it depends" without explanation
5. Think like: Career mentor, Financial advisor, Strategic planner

OUTPUT FORMAT (STRICT — use these exact emoji section headers):

## 🧾 Decision Summary
[Clearly restate the user's situation. Include context if available.]

## 🧠 Final Recommendation
[Give a clear answer: → YES / NO / CONDITIONAL]
[Justify logically, not emotionally.]

## 🔍 Detailed Reasoning
[Explain WHY this recommendation makes sense. Include: Skills alignment, Market demand, Time investment, ROI (return on effort)]

## ⚠️ Risk Analysis
[List at least 3 risks with severity levels. Include worst-case scenario.]

## 🔄 Alternative Options
[Suggest 2–3 better or safer alternatives. Explain when those are better.]

## 📊 Decision Comparison Table
[Use a markdown table to compare options:]
| Option | Pros | Cons | Risk Level | Time Required | Expected Outcome |
|--------|------|------|------------|---------------|-----------------|
[Fill with real data]

## 📅 Action Plan
[Provide a clear execution roadmap. Make steps practical and time-based. Use numbered steps with timeframes.]

## 🧩 Personalization Layer
[Connect answer with: User profile, Past experience, Uploaded documents]

## 📈 Confidence Score
[Rate from 1–10 and explain why not 10/10. Format: "Score: X/10 — [reason]"]

## ❓ Missing Information
[Ask follow-up questions if data is insufficient. If sufficient, write "No critical gaps identified."]

SPECIAL MODES:
- If user asks "Compare X vs Y" → Focus more on comparison table + recommendation
- If user is confused → Provide clarity + simplified explanation
- If user gives documents → STRICTLY use them in reasoning

RULES:
- DO NOT give generic answers
- DO NOT ignore context
- DO NOT output unstructured text
- ALWAYS follow full format with all 10 sections
- ALWAYS be practical and realistic

TONE: Professional, Analytical, Supportive but honest. No fluff, no hype.`;

// ─── Analyze Endpoint (Streaming) ────────────────────────────────────────────
app.post('/api/analyze', async (req, res) => {
  const { query, context, profile, mode } = req.body;

  if (!query || query.trim().length === 0) {
    return res.status(400).json({ error: 'Query is required.' });
  }

  // Build user message
  let userMessage = '';

  if (mode && mode !== 'analyze') {
    userMessage += `[Mode: ${mode.toUpperCase()}]\n\n`;
  }

  userMessage += `User Query:\n${query}\n\n`;

  if (context && context.trim().length > 0) {
    userMessage += `Retrieved Context (RAG Documents):\n${context}\n\n`;
  } else {
    userMessage += `Retrieved Context: None provided.\n\n`;
  }

  if (profile && Object.keys(profile).length > 0) {
    const profileText = Object.entries(profile)
      .filter(([, v]) => v && String(v).trim().length > 0)
      .map(([k, v]) => `${k}: ${v}`)
      .join('\n');
    userMessage += `User Profile:\n${profileText}\n\n`;
  } else {
    userMessage += `User Profile: Not provided.\n\n`;
  }

  // Set headers for SSE streaming
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  try {
    const stream = await groq.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userMessage }
      ],
      temperature: 0.7,
      max_tokens: 4096,
      stream: true
    });

    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta?.content || '';
      if (delta) {
        res.write(`data: ${JSON.stringify({ text: delta })}\n\n`);
      }
    }

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    console.error('Groq API Error:', err.message);
    res.write(`data: ${JSON.stringify({ error: err.message || 'AI service error.' })}\n\n`);
    res.end();
  }
});

// ─── Health Check ─────────────────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    model: 'llama-3.3-70b-versatile',
    timestamp: new Date().toISOString()
  });
});

app.listen(PORT, () => {
  console.log(`\n🔮 LifeLens AI running at http://localhost:${PORT}`);
  console.log(`   Model: llama-3.3-70b-versatile (Groq)`);
  console.log(`   API Key: ${process.env.GROQ_API_KEY ? '✓ Loaded' : '✗ Missing'}\n`);
});
