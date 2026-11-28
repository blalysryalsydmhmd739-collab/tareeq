import { POST as analyzeReportPOST } from '../analyze-report/route';

export const runtime = 'nodejs';

/**
 * Backwards-compatible route for report moderation analysis.
 * Re-routes directly to the centralized analyzer engine.
 */
export const POST = analyzeReportPOST;
