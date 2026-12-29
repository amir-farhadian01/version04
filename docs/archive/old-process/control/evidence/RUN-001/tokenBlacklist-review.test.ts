import { describe, it, expect, vi } from 'vitest';
const state = vi.hoisted(() => ({ offline: false, values: new Map<string,string>() }));
vi.mock('../../../../lib/redis.js', () => ({getRedis: () => ({
 set: async (key:string,value:string) => { if(state.offline) throw Error('offline'); state.values.set(key,value); return 'OK'; },
 get: async (key:string) => {if(state.offline) throw Error('offline');return state.values.get(key)??null;},
 del: async (key:string) => state.values.delete(key),
})}));
import {blacklistToken,isTokenBlacklisted} from '../../../../lib/tokenBlacklist.js';
describe('independent outage transition review',()=>{
 it('keeps a successful logout revoked when Redis subsequently becomes unavailable',async()=>{
  await blacklistToken('manager-synthetic-transition-token',900);
  expect(await isTokenBlacklisted('manager-synthetic-transition-token')).toBe(true);
  state.offline=true;
  expect(await isTokenBlacklisted('manager-synthetic-transition-token')).toBe(true);
 });
});
