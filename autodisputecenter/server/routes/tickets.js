const express = require('express');
const router = express.Router();
const supabase = require('../db/supabase');
const { requireAuth, requireDealer } = require('../middleware/auth');

// Generate ticket ID e.g. ADC-2026-09241
function generateTicketId() {
  const year = new Date().getFullYear();
  const num = String(Math.floor(10000 + Math.random() * 90000));
  return `ADC-${year}-${num}`;
}

// =============================================
// POST /api/tickets  — consumer creates a ticket
// =============================================
router.post('/', requireAuth, async (req, res) => {
  const { dealerId, topic, vehicle, vin, purchaseDate, message, consumerName, consumerEmail } = req.body;

  if (!dealerId || !topic || !message) {
    return res.status(400).json({ error: 'Dealer, topic, and message are required.' });
  }

  const ticketId = generateTicketId();

  // Create ticket
  const { data: ticket, error: ticketError } = await supabase
    .from('tickets')
    .insert({
      id: ticketId,
      consumer_id: req.user.id,
      dealer_id: dealerId,
      consumer_name: consumerName || req.user.firstName,
      consumer_email: consumerEmail || req.user.email,
      topic,
      vehicle,
      vin,
      purchase_date: purchaseDate || null,
      status: 'open',
      dealer_viewed: false,
      consumer_viewed: true,
    })
    .select()
    .single();

  if (ticketError) {
    console.error('Ticket create error:', ticketError);
    return res.status(500).json({ error: 'Failed to create ticket.' });
  }

  // Add opening message
  await supabase.from('messages').insert({
    ticket_id: ticketId,
    sender_role: 'consumer',
    sender_name: consumerName || req.user.firstName,
    text: message,
  });

  res.status(201).json({ ticket, message: 'Ticket created successfully.' });
});

// =============================================
// GET /api/tickets/mine  — consumer's own tickets
// =============================================
router.get('/mine', requireAuth, async (req, res) => {
  const { data, error } = await supabase
    .from('tickets')
    .select(`
      *,
      dealers (name, city),
      messages (id, sender_role, sender_name, text, audio_url, created_at)
    `)
    .eq('consumer_id', req.user.id)
    .order('created_at', { ascending: false });

  if (error) return res.status(500).json({ error: 'Failed to fetch tickets.' });
  res.json(data);
});

// =============================================
// GET /api/tickets/dealer  — dealer's incoming tickets
// =============================================
router.get('/dealer', requireAuth, requireDealer, async (req, res) => {
  const { search } = req.query;

  let query = supabase
    .from('tickets')
    .select(`
      *,
      messages (id, sender_role, sender_name, text, audio_url, created_at)
    `)
    .eq('dealer_id', req.user.dealerId)
    .order('created_at', { ascending: false });

  if (search) {
    query = query.or(`consumer_name.ilike.%${search}%,id.ilike.%${search}%,vin.ilike.%${search}%`);
  }

  const { data, error } = await query;
  if (error) return res.status(500).json({ error: 'Failed to fetch tickets.' });
  res.json(data);
});

// =============================================
// GET /api/tickets/:id  — single ticket with messages
// =============================================
router.get('/:id', requireAuth, async (req, res) => {
  const { data: ticket, error } = await supabase
    .from('tickets')
    .select(`
      *,
      dealers (name, city, phone, email, contact_name, contact_title),
      messages (id, sender_role, sender_name, text, audio_url, transcript, translation, created_at),
      attachments (id, file_name, file_url, file_size, file_type)
    `)
    .eq('id', req.params.id)
    .single();

  if (error || !ticket) return res.status(404).json({ error: 'Ticket not found.' });

  // Verify access — only consumer who owns it or dealer it belongs to
  const isOwner = ticket.consumer_id === req.user.id;
  const isDealer = req.user.role === 'dealer' && ticket.dealer_id === req.user.dealerId;
  if (!isOwner && !isDealer) {
    return res.status(403).json({ error: 'Access denied.' });
  }

  // Mark viewed
  if (req.user.role === 'dealer' && !ticket.dealer_viewed) {
    await supabase.from('tickets').update({ dealer_viewed: true }).eq('id', ticket.id);
  }
  if (req.user.role === 'consumer' && !ticket.consumer_viewed) {
    await supabase.from('tickets').update({ consumer_viewed: true }).eq('id', ticket.id);
  }

  res.json(ticket);
});

// =============================================
// POST /api/tickets/:id/messages  — send a message
// =============================================
router.post('/:id/messages', requireAuth, async (req, res) => {
  const { text, audioUrl } = req.body;

  if (!text && !audioUrl) {
    return res.status(400).json({ error: 'Message text or audio is required.' });
  }

  // Verify ticket access
  const { data: ticket } = await supabase
    .from('tickets')
    .select('*')
    .eq('id', req.params.id)
    .single();

  if (!ticket) return res.status(404).json({ error: 'Ticket not found.' });
  if (ticket.status === 'resolved') return res.status(400).json({ error: 'This ticket has been resolved.' });

  const isConsumer = ticket.consumer_id === req.user.id;
  const isDealer = req.user.role === 'dealer' && ticket.dealer_id === req.user.dealerId;
  if (!isConsumer && !isDealer) return res.status(403).json({ error: 'Access denied.' });

  const senderRole = req.user.role;
  const senderName = req.user.role === 'dealer' ? 'Dealership' : req.user.firstName;

  const { data: message, error } = await supabase
    .from('messages')
    .insert({
      ticket_id: req.params.id,
      sender_role: senderRole,
      sender_name: senderName,
      text: text || null,
      audio_url: audioUrl || null,
    })
    .select()
    .single();

  if (error) return res.status(500).json({ error: 'Failed to send message.' });

  // Mark unread for the other side
  if (senderRole === 'dealer') {
    await supabase.from('tickets').update({ consumer_viewed: false }).eq('id', ticket.id);
  } else {
    await supabase.from('tickets').update({ dealer_viewed: false }).eq('id', ticket.id);
  }

  res.status(201).json(message);
});

// =============================================
// PATCH /api/tickets/:id/resolve  — dealer resolves ticket
// =============================================
router.patch('/:id/resolve', requireAuth, requireDealer, async (req, res) => {
  const { data: ticket } = await supabase
    .from('tickets')
    .select('*')
    .eq('id', req.params.id)
    .single();

  if (!ticket) return res.status(404).json({ error: 'Ticket not found.' });
  if (ticket.dealer_id !== req.user.dealerId) return res.status(403).json({ error: 'Access denied.' });

  await supabase.from('tickets').update({ status: 'resolved' }).eq('id', ticket.id);

  // Add system message
  await supabase.from('messages').insert({
    ticket_id: ticket.id,
    sender_role: 'system',
    sender_name: 'System',
    text: '✅ This ticket has been marked as resolved by the dealership. The conversation is now closed.',
  });

  res.json({ message: 'Ticket resolved.' });
});

module.exports = router;
