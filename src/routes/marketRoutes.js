const router = require('express').Router();
const marketController = require('../controllers/marketController');
const { authenticate } = require('../middleware/auth');

router.get('/overview', marketController.overview);
router.get('/coins', marketController.coins);
router.get('/transactions', authenticate, marketController.transactions);

module.exports = router;
