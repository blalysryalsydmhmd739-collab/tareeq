import { vi } from 'vitest';

// Mock server-only package to allow server-side code testing in vitest
vi.mock('server-only', () => ({}));
