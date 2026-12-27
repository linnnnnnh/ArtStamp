const assert = require('node:assert/strict');
const { afterEach, beforeEach, mock, test } = require('node:test');
const xrpl = require('xrpl');
const mintToken = require('../mintToken');

const HASH = 'ab'.repeat(32);
let disconnect;

// nothing here reaches the network, and the wallet is generated locally
function mockLedger(result) {
    mock.method(xrpl.Client.prototype, 'connect', async () => {});
    mock.method(xrpl.Client.prototype, 'submitAndWait', async (tx) => ({ result: { ...result, URI: tx.URI } }));
    disconnect = mock.method(xrpl.Client.prototype, 'disconnect', async () => {});
}

beforeEach(() => { process.env.XRPL_SECRET = xrpl.Wallet.generate().seed; });
afterEach(() => { mock.restoreAll(); delete process.env.XRPL_SECRET; });

test('returns the date and hash of the transaction', async () => {
    mockLedger({ date: 1, hash: 'TX', meta: { TransactionResult: 'tesSUCCESS' } });

    assert.deepEqual(await mintToken(HASH), { txDate: 1, txHash: 'TX', txURI: HASH });
    assert.equal(disconnect.mock.callCount(), 1);
});

test('throws when the transaction failed on the ledger, and still disconnects', async () => {
    mockLedger({ date: 1, hash: 'TX', meta: { TransactionResult: 'tecINSUFFICIENT_RESERVE' } });

    await assert.rejects(mintToken(HASH), /tecINSUFFICIENT_RESERVE/);
    assert.equal(disconnect.mock.callCount(), 1);
});

test('explains that the wallet seed is missing', async () => {
    delete process.env.XRPL_SECRET;

    await assert.rejects(mintToken(HASH), /XRPL_SECRET is missing/);
});
