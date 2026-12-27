const SERVER_URL = 'http://localhost:3000';

const saveButton = document.getElementById('scrapeAndSave');
const downloadArea = document.getElementById('download');
const statusMessage = document.getElementById('statusMessage');
const imageList = document.getElementById('images');


// 1. Click on the button: scrape the page, send the conversation to the server, offer the download
saveButton.addEventListener('click', async () => {
    // each click mints a timestamp, so ignore further clicks until this one is done
    saveButton.disabled = true;
    downloadArea.replaceChildren();
    imageList.replaceChildren();
    statusMessage.innerText = '';

    try {
        const conversationContent = await scrapeActiveTab();
        if (conversationContent.length === 0) {
            statusMessage.innerText = 'No conversation found';
            return;
        }

        showImages(conversationContent);
        statusMessage.innerText = 'Creating the Certificate and the Creative process, please wait and keep this window open...';

        const response = await postToServer('/create-pdf', { conversationContent });
        showDownloadLink(await response.blob());
        statusMessage.innerText = 'Download ready! Please download the PDFs by clicking on the above button.\n' +
            'Then choose your final artwork to display in our registry.';
    } catch (error) {
        console.error('Error creating the PDFs:', error);
        statusMessage.innerText = `Error generating PDFs: ${error.message}`;
    } finally {
        saveButton.disabled = false;
    }
});

async function scrapeActiveTab() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const [{ result }] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: scrapePromptsFromAI,
    });
    return result ?? [];
}


// 2. Scrape the conversation. This function runs inside the web page: it cannot use anything defined outside of it.
function scrapePromptsFromAI() {
    const all = (selector) => [...document.querySelectorAll(selector)];

    const sites = [
        {
            name: 'ChatGPT',
            prompts: all('div[data-message-author-role="user"], div[data-message-author-role="assistant"]'),
            images: all('[aria-label="Show Image"] img'),
        },
        {
            // The prompt is the bold text next to the mention of its author.
            // Discord ends its class names with a hash that changes over time, so only match their beginning.
            name: 'Midjourney on Discord',
            prompts: all('span.mention.interactive[class*="wrapper_"]')
                .map((mention) => mention.parentElement.querySelector('strong'))
                .filter(Boolean),
            images: all('[class*="mediaAttachmentsContainer_"] img'),
        },
        {
            name: 'Stable Diffusion',
            prompts: all('#prompts'),
            images: all('div.h-full.w-full.cursor-pointer img'),
        },
    ].filter((site) => site.prompts.length > 0);

    const prompts = new Set(sites.flatMap((site) => site.prompts));
    const images = new Set(sites.flatMap((site) => site.images));

    // Go through the page in reading order, so that each image stays next to its own prompt
    return all('*').flatMap((element) => {
        if (images.has(element)) return element.src ? [{ type: 'image', url: element.src }] : [];
        if (!prompts.has(element)) return [];

        const text = element.textContent.trim();
        return text ? [{ type: 'text', text }] : [];
    });
}


// 3. Show the result in the popup
function showDownloadLink(blob) {
    const downloadLink = document.createElement('a');
    downloadLink.href = URL.createObjectURL(blob);
    downloadLink.download = 'combined-pdfs.zip';
    downloadLink.textContent = 'Download PDFs';
    downloadLink.classList.add('download-link');
    downloadArea.append(downloadLink);
}

function showImages(conversationContent) {
    for (const { type, url } of conversationContent) {
        if (type !== 'image') continue;

        const container = document.createElement('div');
        container.classList.add('image-container');

        const radioInput = document.createElement('input');
        radioInput.type = 'radio';
        radioInput.name = 'image-selection';
        radioInput.classList.add('image-selection');
        radioInput.addEventListener('change', () => showSelectButton(container, url));

        const img = document.createElement('img');
        img.src = url;
        img.classList.add('scraped-images');

        container.append(radioInput, img);
        imageList.append(container);
    }
}


// 4. Send the chosen image to the registry
function showSelectButton(container, imageUrl) {
    // only one 'Select' button at a time
    imageList.querySelectorAll('.select-btn').forEach((button) => button.remove());

    const selectButton = document.createElement('button');
    selectButton.innerText = 'Select';
    selectButton.classList.add('select-btn');
    selectButton.addEventListener('click', async () => {
        selectButton.disabled = true;
        try {
            await postToServer('/upload-image', { imageUrl });
            selectButton.innerText = 'Added to the registry';
        } catch (error) {
            console.error('Error sending the image:', error);
            statusMessage.innerText = `Error sending the image: ${error.message}`;
            selectButton.disabled = false;
        }
    });
    container.append(selectButton);
}


async function postToServer(path, body) {
    const response = await fetch(SERVER_URL + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
    if (!response.ok) {
        const { error, message } = await response.json().catch(() => ({}));
        throw new Error(error || message || `HTTP error ${response.status}`);
    }
    return response;
}
