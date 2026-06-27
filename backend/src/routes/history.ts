import { Router, Response } from 'express';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';
import { getHistory, deleteHistoryEntry } from '../services/supabaseService';

const router = Router();

router.get('/', authenticate, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const limit = Math.min(parseInt(req.query.limit as string ?? '50', 10), 100);
    const history = await getHistory(req.user!.id, limit);
    res.json({ history });
  } catch (err) {
    console.error('[History] Get error:', err);
    res.status(500).json({ error: 'Failed to fetch history' });
  }
});

router.delete('/:id', authenticate, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const { id } = req.params;

  if (!id) {
    res.status(400).json({ error: 'History entry ID is required' });
    return;
  }

  try {
    await deleteHistoryEntry(id, req.user!.id);
    res.json({ success: true });
  } catch (err) {
    console.error('[History] Delete error:', err);
    res.status(500).json({ error: 'Failed to delete history entry' });
  }
});

export default router;
