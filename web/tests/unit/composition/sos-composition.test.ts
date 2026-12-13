import { describe, expect, it } from 'vitest';
import * as composition from '@/composition/sos';
import * as iceProfile from '@/data/sos/ice-profile-store';
import * as sosClient from '@/data/sos/sos-client';

const FROM_ICE_PROFILE = ['readIceProfile', 'saveIceProfile'] as const;
const FROM_SOS_CLIENT = ['getSosConfig', 'saveSosConfig', 'triggerSosAlert', 'validateSosPhone'] as const;

describe('composition SOS', () => {
  it('meneruskan store profil ICE yang sama persis', () => {
    for (const name of FROM_ICE_PROFILE) expect(composition[name], name).toBe(iceProfile[name]);
  });

  it('meneruskan klien SOS yang sama persis', () => {
    for (const name of FROM_SOS_CLIENT) expect(composition[name], name).toBe(sosClient[name]);
  });

  it('tidak mengekspor nama lain', () => {
    expect(Object.keys(composition).sort()).toEqual([...FROM_ICE_PROFILE, ...FROM_SOS_CLIENT].sort());
  });
});
