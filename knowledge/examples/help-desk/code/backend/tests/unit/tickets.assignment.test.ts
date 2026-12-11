import { describe, expect, it } from 'vitest';
import { formatTicketNo, selectAgentForAutoAssign } from '../../src/modules/tickets/tickets.service';
import type { AgentWorkload } from '../../src/modules/tickets/tickets.types';

const agent = (agentId: number, openCount: number, lastAssignedAt: string | null): AgentWorkload => ({
  agentId,
  agentName: `Agent ${agentId}`,
  openCount,
  lastAssignedAt,
});

describe('auto-assignment policy', () => {
  it('[UT-HD-017] picks the agent with the fewest open tickets', () => {
    const workloads = [agent(1, 3, '2026-01-01T10:00:00Z'), agent(2, 1, '2026-01-01T11:00:00Z'), agent(3, 2, null)];
    expect(selectAgentForAutoAssign(workloads, 5)).toBe(2);
  });

  it('[UT-HD-018] breaks ties round-robin: least recently assigned first, never-assigned before all', () => {
    expect(selectAgentForAutoAssign([agent(1, 1, '2026-01-02T00:00:00Z'), agent(2, 1, '2026-01-01T00:00:00Z')], 5)).toBe(2);
    expect(selectAgentForAutoAssign([agent(1, 1, '2026-01-02T00:00:00Z'), agent(2, 1, null)], 5)).toBe(2);
    expect(selectAgentForAutoAssign([agent(4, 0, null), agent(3, 0, null)], 5)).toBe(3);
  });

  it('[UT-HD-019] skips agents at MAX_OPEN_TICKETS_PER_AGENT and returns null when nobody has capacity', () => {
    expect(selectAgentForAutoAssign([agent(1, 5, null), agent(2, 4, null)], 5)).toBe(2);
    expect(selectAgentForAutoAssign([agent(1, 5, null), agent(2, 6, null)], 5)).toBeNull();
    expect(selectAgentForAutoAssign([], 5)).toBeNull();
  });

  it('[UT-HD-020] formats the business ticket number as HD-###### (zero padded)', () => {
    expect(formatTicketNo(7)).toBe('HD-000007');
    expect(formatTicketNo(123456)).toBe('HD-123456');
  });
});
