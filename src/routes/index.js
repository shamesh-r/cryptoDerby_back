const router = require('express').Router();
const authRoutes = require('./authRoutes');
const challengeRoutes = require('./challengeRoutes');
const marketRoutes = require('./marketRoutes');
const eventsController = require('../controllers/eventsController');

router.get('/health', eventsController.health);
router.get('/events', eventsController.stream);
router.use('/auth', authRoutes);
router.use('/challenges', challengeRoutes);
router.use('/market', marketRoutes);

module.exports = router;
