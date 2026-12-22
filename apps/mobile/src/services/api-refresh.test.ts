import test from 'node:test';
import assert from 'node:assert/strict';
import {getMyTrips, setOnUnauthorized, getItineraryById} from './api';

test('only authenticated requests retry, at most once, after a 401', async () => {
    const original = globalThis.fetch;
    const calls: Array<string | null> = [];
    const retries: boolean[] = [];
    let expired = false;
    try {
        globalThis.fetch = async (_, init) => {
            const token = new Headers(init?.headers).get('authorization');
            calls.push(token);
            return token === 'Bearer refreshed' && !expired
                ? Response.json({purchasedItineraries: [{id:'trip'}]})
                : Response.json({}, {status:401});
        };
        setOnUnauthorized(async (_, retried) => {
            retries.push(retried);
            return retried ? null : 'refreshed';
        });
        assert.equal((await getMyTrips('old')).purchasedItineraries.length,1);
        expired=true;
        await assert.rejects(getMyTrips('old'));
        await assert.rejects(getItineraryById('trip'));
        assert.deepEqual(retries,[false,false,true]);
        assert.deepEqual(calls,['Bearer old','Bearer refreshed','Bearer old','Bearer refreshed',null]);
    } finally {
        globalThis.fetch=original;
        setOnUnauthorized(null);
    }
});
