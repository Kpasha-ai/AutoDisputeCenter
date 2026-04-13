const express = require('express');
const router = express.Router();
const Anthropic = require('@anthropic-ai/sdk');
const { requireAuth } = require('../middleware/auth');

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// =============================================
// POST /api/ai/scrub  — rewrite message to professional tone
// =============================================
router.post('/scrub', requireAuth, async (req, res) => {
  const { text } = req.body;
  if (!text?.trim()) return res.status(400).json({ error: 'Text is required.' });

  try {
    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 400,
      system: 'You are a professional customer service editor for an auto dealership. Rewrite the provided message to be polished, professional, and empathetic. Remove profanity, slang, aggressive or rude language. Fix grammar, spelling, and punctuation. Keep the same core meaning and intent but in a warm, customer-service tone. Return ONLY the rewritten message — no labels, no preamble, no quotes.',
      messages: [{ role: 'user', content: text }],
    });

    const scrubbed = message.content.map(b => b.text || '').join('').trim();
    res.json({ result: scrubbed });
  } catch (err) {
    console.error('Scrub error:', err);
    res.status(500).json({ error: 'Failed to scrub message.' });
  }
});

// =============================================
// POST /api/ai/translate  — translate text to a language
// =============================================
router.post('/translate', requireAuth, async (req, res) => {
  const { text, lang } = req.body;
  if (!text?.trim()) return res.status(400).json({ error: 'Text is required.' });

  const langName = lang === 'zh' ? 'Chinese (Simplified)' : 'Spanish';

  try {
    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 600,
      system: `You are a professional translator. Translate the provided text into ${langName}. Return ONLY the translated text — no preamble, no labels, no quotation marks.`,
      messages: [{ role: 'user', content: text }],
    });

    const translated = message.content.map(b => b.text || '').join('').trim();
    res.json({ result: translated });
  } catch (err) {
    console.error('Translate error:', err);
    res.status(500).json({ error: 'Failed to translate message.' });
  }
});

// =============================================
// POST /api/ai/transcribe  — transcribe audio (base64)
// =============================================
router.post('/transcribe', requireAuth, async (req, res) => {
  const { audioBase64, mimeType } = req.body;
  if (!audioBase64) return res.status(400).json({ error: 'Audio data is required.' });

  try {
    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1000,
      system: 'You are a voice message transcription service for AutoDisputeCenter, a California auto dealership dispute platform. Transcribe the audio accurately. Return ONLY the verbatim transcript — no preamble, no labels, no quotation marks. If the audio is inaudible or contains no speech, respond with exactly: [No speech detected]',
      messages: [{
        role: 'user',
        content: [
          { type: 'document', source: { type: 'base64', media_type: mimeType || 'audio/webm', data: audioBase64 } },
          { type: 'text', text: 'Please transcribe this voice message.' }
        ]
      }],
    });

    const transcript = message.content.map(b => b.text || '').join('').trim();
    res.json({ result: transcript });
  } catch (err) {
    console.error('Transcribe error:', err);
    res.status(500).json({ error: 'Failed to transcribe audio.' });
  }
});

module.exports = router;
