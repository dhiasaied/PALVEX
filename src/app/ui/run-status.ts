import type { RunState } from '../core/board.store';
export const STATE_CLASS: Record<RunState, string> = { Sealed: 'ok', Loading: 'work', 'On hold': 'hold', Planned: 'wait' };
