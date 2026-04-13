const express = require('express');
const router = express.Router();
const supabase = require('../db/supabase');

// =============================================
// GET /api/dealers  — list all dealers (with optional search/filter)
// =============================================
router.get('/', async (req, res) => {
  const { search, brand } = req.query;

  let query = supabase.from('dealers').select('*').order('name');

  if (brand && brand !== 'all') {
    query = query.eq('brand', brand);
  }
  if (search) {
    query = query.or(`name.ilike.%${search}%,city.ilike.%${search}%`);
  }

  const { data, error } = await query;

  if (error) return res.status(500).json({ error: 'Failed to fetch dealers.' });
  res.json(data);
});

// =============================================
// GET /api/dealers/:id  — single dealer detail
// =============================================
router.get('/:id', async (req, res) => {
  const { data, error } = await supabase
    .from('dealers')
    .select('*')
    .eq('id', req.params.id)
    .single();

  if (error || !data) return res.status(404).json({ error: 'Dealer not found.' });
  res.json(data);
});

module.exports = router;
