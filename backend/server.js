const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const crypto = require('crypto');
const fs = require('fs/promises');
const { pipeline } = require('stream/promises');
const archiver = require('archiver');
const cors = require('cors');
const express = require('express');
const mintToken = require('./mintToken');
const { createProcessPdf, createCertificate, fetchImageAsPng } = require('./pdf');

const PORT = 3000;
const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const ALLOWED_ORIGIN = /^(chrome-extension:\/\/[a-p]{32}|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/;

const isValidItem = (item) =>
    (item?.type === 'text' && typeof item.text === 'string') ||
    (item?.type === 'image' && typeof item.url === 'string');

async function sendZip(res, files) {
    const archive = archiver('zip');
    for (const [name, content] of Object.entries(files)) {
        archive.append(content, { name });
    }
    archive.finalize();

    res.attachment('combined-pdfs.zip');
    await pipeline(archive, res);
}

function createApp({ mint = mintToken, dataDir = __dirname } = {}) {
    const storageDir = path.join(dataDir, 'storage');
    const artworksDir = path.join(dataDir, 'final-artworks');
    const app = express();

    // This server signs transactions with your wallet: only accept this computer,
    // and only pages from the extension or the local frontend, not any website you visit.
    app.use((req, res, next) => {
        const { origin } = req.headers;
        if (!LOOPBACK.has(req.socket.remoteAddress) || (origin && !ALLOWED_ORIGIN.test(origin))) {
            return res.status(403).json({ message: 'Forbidden' });
        }
        next();
    });
    app.use(cors({ origin: ALLOWED_ORIGIN }));
    app.use(express.json({ limit: '10mb' }));

    // Turn the scraped conversation into a PDF, mint its hash, and send back the PDF with its certificate
    app.post('/create-pdf', async (req, res) => {
        const { conversationContent } = req.body;
        if (!Array.isArray(conversationContent) || !conversationContent.length || !conversationContent.every(isValidItem)) {
            return res.status(400).json({ message: 'conversationContent must be a non-empty list of texts and images' });
        }

        try {
            const processPdf = await createProcessPdf(conversationContent);

            // Keep a copy before minting: without this exact file, the hash on the ledger proves nothing.
            const jobDir = path.join(storageDir, `${Date.now()}-${crypto.randomUUID()}`);
            await fs.mkdir(jobDir, { recursive: true });
            await fs.writeFile(path.join(jobDir, 'creative-process.pdf'), processPdf);

            const hash = crypto.createHash('sha256').update(processPdf).digest('hex');
            const certificate = await createCertificate(await mint(hash));
            await fs.writeFile(path.join(jobDir, 'certificate-of-timestamp.pdf'), certificate);
            console.log(`Creative process timestamped, saved in ${jobDir}`);

            await sendZip(res, {
                'creative-process.pdf': processPdf,
                'certificate-of-timestamp.pdf': certificate,
            });
        } catch (error) {
            console.error('Error creating the PDFs:', error);
            if (!res.headersSent) {
                res.status(500).json({ message: 'Error processing your request', error: error.message });
            }
        }
    });

    // Add the selected image to the registry shown on the frontend
    app.post('/upload-image', async (req, res) => {
        try {
            const image = await fetchImageAsPng(req.body.imageUrl);

            await fs.mkdir(artworksDir, { recursive: true });
            await fs.writeFile(path.join(artworksDir, `${Date.now()}-${crypto.randomUUID()}.png`), image);

            res.json({ message: 'Image stored successfully' });
        } catch (error) {
            console.error('Error storing image:', error);
            res.status(500).json({ message: 'Error storing image', error: error.message });
        }
    });

    app.use('/final-artworks', express.static(artworksDir));

    app.get('/api/latest-image', async (req, res) => {
        const files = await fs.readdir(artworksDir).catch(() => []);
        if (files.length === 0) {
            return res.status(404).json({ error: 'No image has been uploaded yet.' });
        }
        // file names start with their upload time, so this is the upload order
        const urls = files.sort().map((file) =>
            `${req.protocol}://${req.get('host')}/final-artworks/${encodeURIComponent(file)}`);
        res.json({ urls });
    });

    return app;
}

if (require.main === module) {
    createApp().listen(PORT, () => {
        console.log(`Server listening at http://localhost:${PORT}`);
    });
}

module.exports = createApp;
