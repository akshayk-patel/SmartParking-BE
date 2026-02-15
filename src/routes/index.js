const express = require('express');
const parkingRoutes = require('../modules/parking/parking.routes');

const router = express.Router();

router.use('/parking', parkingRoutes);

router.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

module.exports = router;
