const xrpl = require('xrpl');

const XRPL_TESTNET = 'wss://s.altnet.rippletest.net:51233';

// Mint an NFT whose URI is the given hash (hex). The date of the transaction is the timestamp.
async function mintToken(hash) {
    if (!process.env.XRPL_SECRET) {
        throw new Error('XRPL_SECRET is missing, see backend/.env.example');
    }
    const wallet = xrpl.Wallet.fromSeed(process.env.XRPL_SECRET);
    const client = new xrpl.Client(XRPL_TESTNET);

    try {
        await client.connect();

        const { result } = await client.submitAndWait({
            TransactionType: 'NFTokenMint',
            Account: wallet.address,
            NFTokenTaxon: 0,
            Flags: xrpl.NFTokenMintFlags.tfTransferable,
            URI: hash,
            TransferFee: 0,
        }, { autofill: true, wallet });

        // A transaction can be written to the ledger and still have failed: submitAndWait does not throw then.
        const outcome = result.meta?.TransactionResult;
        if (outcome !== 'tesSUCCESS') {
            throw new Error(`The NFT was not minted: ${outcome}`);
        }

        return { txDate: result.date, txHash: result.hash, txURI: result.URI };
    } finally {
        await client.disconnect();
    }
}

module.exports = mintToken;
