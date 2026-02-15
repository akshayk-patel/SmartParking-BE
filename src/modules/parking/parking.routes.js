const express = require('express');
const router = express.Router();
const parkingController = require('./parking.controller');

router.post('/check-in', parkingController.checkIn);
router.post('/check-out', parkingController.checkOut);
router.get('/availability', parkingController.getAvailability);

module.exports = router;
