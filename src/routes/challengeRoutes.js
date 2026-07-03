const router = require('express').Router();
const challengeController = require('../controllers/challengeController');
const { authenticate } = require('../middleware/auth');

router.get('/', challengeController.list);
router.get('/dashboard', authenticate, challengeController.dashboard);
router.get('/history', authenticate, challengeController.history);
router.get('/my-active', authenticate, challengeController.myActive);
router.post('/', authenticate, challengeController.create);
router.get('/:id', authenticate, challengeController.getById);
router.post('/:id/join', authenticate, challengeController.join);
router.post('/:id/select-coin', authenticate, challengeController.selectCoin);

module.exports = router;
