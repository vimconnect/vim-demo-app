import { describe, it, expect, vi } from 'vitest';
import type { VimSDK } from '@vimconnect/app-sdk';
import { READ_ONLY_ERROR, createAppSurface } from '@/lib/auto-runner-surfaces';
import type { RunnableOp, WritebackTarget } from '@/lib/auto-runner-engine';

const update = vi.fn().mockResolvedValue('written');
const read = vi.fn().mockResolvedValue('read');
const sdk = {
  ehr: {
    context: { encounter: { hasPermission: () => true, requestPermission: vi.fn(), update } },
    api: { api: { getCapability: () => ({ available: true, disruptive: false, permissionState: 'granted' }), lookup: read, charge: read } },
  },
} as unknown as VimSDK;

const target = { entity: 'encounter', field: 'subjective.chiefComplaintNotes' } as unknown as WritebackTarget;
const disruptiveOp = { key: 'ehr.api.charge', namespace: 'api', method: 'charge', disruptive: true } as unknown as RunnableOp;
const readOp = { key: 'ehr.api.lookup', namespace: 'api', method: 'lookup', disruptive: false } as unknown as RunnableOp;
const noLog = () => {};

describe('createAppSurface in read-only mode', () => {
  it('refuses a writeback without calling the SDK', async () => {
    const surface = createAppSurface(sdk, { readOnly: true });
    await expect(surface.writeback(target, {}, 'override', noLog)).rejects.toThrow(READ_ONLY_ERROR);
    expect(update).not.toHaveBeenCalled();
  });

  it('refuses a disruptive API call but still runs a read', async () => {
    const surface = createAppSurface(sdk, { readOnly: true });
    await expect(surface.callApi(disruptiveOp, [], noLog)).rejects.toThrow(READ_ONLY_ERROR);
    expect(read).not.toHaveBeenCalled();
    await expect(surface.callApi(readOp, [], noLog)).resolves.toBe('read');
  });

  it('writes when read-only is off', async () => {
    await expect(createAppSurface(sdk).writeback(target, {}, 'override', noLog)).resolves.toBe('written');
  });
});
