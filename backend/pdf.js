const { PDFDocument, PageSizes, StandardFonts, degrees } = require('pdf-lib');
const sharp = require('sharp');
const { rippleTimeToISOTime } = require('xrpl');

const MARGIN = 50;
const FONT_SIZE = 12;
const LINE_HEIGHT = 16;

// Download an image and convert it to PNG. Throws if the URL is unreachable or is not an image.
async function fetchImageAsPng(url) {
    const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
    if (!response.ok) throw new Error(`Failed to fetch image: HTTP ${response.status}`);

    return sharp(Buffer.from(await response.arrayBuffer())).png().toBuffer();
}

// The built-in PDF fonts only cover Western European characters and pdf-lib throws on anything else.
// Write the other characters (emoji, Chinese...) as their code point, so that no part of a prompt is lost.
function toEncodableText(text, font) {
    const supported = new Set(font.getCharacterSet());

    return Array.from(text.normalize('NFC').replace(/\t/g, '    '), (char) => {
        const codePoint = char.codePointAt(0);
        if (char === '\n' || char === '\r' || supported.has(codePoint)) return char;
        return `[U+${codePoint.toString(16).toUpperCase().padStart(4, '0')}]`;
    }).join('');
}

function wrapText(text, font, maxWidth) {
    const fits = (string) => font.widthOfTextAtSize(string.trimEnd(), FONT_SIZE) <= maxWidth;
    const lines = [];

    for (const paragraph of text.split(/\r\n|\r|\n/)) {
        let line = '';
        for (let word of paragraph.split(/(?<=\s)/)) {
            if (line && !fits(line + word)) {
                lines.push(line);
                line = '';
            }
            // a single word wider than the page, such as a long URL
            while (!fits(word)) {
                let end = 1;
                while (fits(word.slice(0, end + 1))) end++;
                lines.push(word.slice(0, end));
                word = word.slice(end);
            }
            line += word;
        }
        lines.push(line);
    }

    return lines;
}

function addTextPages(pdfDoc, font, text) {
    const [width, height] = PageSizes.A4;
    const lines = wrapText(toEncodableText(text, font), font, width - 2 * MARGIN);
    const linesPerPage = Math.floor((height - 2 * MARGIN) / LINE_HEIGHT);

    for (let i = 0; i < lines.length; i += linesPerPage) {
        pdfDoc.addPage(PageSizes.A4).drawText(lines.slice(i, i + linesPerPage).join('\n'), {
            x: MARGIN,
            y: height - MARGIN - FONT_SIZE,
            size: FONT_SIZE,
            lineHeight: LINE_HEIGHT,
            font,
        });
    }
}

function addImagePage(pdfDoc, image) {
    const page = pdfDoc.addPage(PageSizes.A4);
    const { width, height } = image.scaleToFit(page.getWidth() - 2 * MARGIN, page.getHeight() - 2 * MARGIN);

    page.drawImage(image, {
        x: (page.getWidth() - width) / 2,
        y: (page.getHeight() - height) / 2,
        width,
        height,
    });
}

// items: [{ type: 'text', text }, { type: 'image', url }], in the order of the conversation
async function createProcessPdf(items) {
    const pdfDoc = await PDFDocument.create();
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);

    for (const item of items) {
        if (item.type === 'text') {
            addTextPages(pdfDoc, font, item.text);
            continue;
        }

        try {
            addImagePage(pdfDoc, await pdfDoc.embedPng(await fetchImageAsPng(item.url)));
        } catch (error) {
            // Say it in the PDF: a silently missing image would make the record misleading.
            console.error('Image left out of the PDF:', error.message);
            addTextPages(pdfDoc, font, `[Image could not be saved: ${item.url.slice(0, 500)}]`);
        }
    }

    return Buffer.from(await pdfDoc.save());
}

async function createCertificate({ txDate, txHash, txURI }) {
    const pdfDoc = await PDFDocument.create();
    const date = new Date(rippleTimeToISOTime(txDate)).toUTCString();

    pdfDoc.addPage(PageSizes.A4).drawText([
        'Certificate of timestamp',
        'Your artwork and your creative process have been recorded;',
        `Date and time: ${date}`,
        'Find your timestamp on the XRPL Testnet (https://testnet.xrpl.org) using the hash:',
        txHash,
        'The hash (SHA-256) of your creative process:',
        txURI,
    ].join('\n'), {
        x: 100,
        y: 100,
        size: FONT_SIZE,
        rotate: degrees(90),
    });

    return Buffer.from(await pdfDoc.save());
}

module.exports = { createProcessPdf, createCertificate, fetchImageAsPng };
