<h1 align="center">
  <br>
  <img src="artstamp B.svg" alt="ArtStamp" width="200">
  <br>
  Timestamp your prompt conversation,
value the creative process in your AI art.
  <br>
</h1>

ArtStamp is a Chrome extension that records the creative process behind an AI-generated image and timestamps it on the XRP Ledger, a public blockchain.

## Why

When an image is made with AI, whether copyright protects it can depend on what the person contributed creatively. ArtStamp helps keep evidence of that process: it saves the prompts and images shown on the page as a PDF, records the PDF's hash on-chain, and gives you a timestamp certificate.

A timestamp can help show that a file existed at a given date. It does not prove who made the image, or that copyright protects it.

## ArtStamp or ConvoCatcher?

[ConvoCatcher](https://github.com/linnnnnnh/ConvoCatcher) is a later prototype that tackles the same problem in a different way.

| | ArtStamp | ConvoCatcher |
|---|---|---|
| Form | Chrome extension | Discord bot |
| Works with | Midjourney on Discord, ChatGPT, Stable Diffusion | Discord channels |
| Reads | The web page you have open | The channel's message history |
| Records message dates | No | Yes |

## Installation

You need [Node.js](https://nodejs.org/) 20.9 or later, and Chrome.

1. Clone the repository with its frontend, which is a submodule:
   ```bash
   git clone --recurse-submodules https://github.com/linnnnnnh/ArtStamp.git
   cd ArtStamp
   ```
2. Install the dependencies:
   ```bash
   npm install --prefix backend
   npm install --prefix frontend
   ```
3. Set up the wallet that signs the timestamps:
   1. Create a **Testnet** wallet with the [XRP faucet](https://xrpl.org/resources/dev-tools/xrp-faucets)
   2. Copy `backend/.env.example` to `backend/.env` and paste the seed of the wallet after `XRPL_SECRET=`
4. Install the extension: open `chrome://extensions`, turn on **Developer mode**, click on **Load unpacked** and choose the `extension` folder

## Technologies

1. XRP Ledger: https://xrpl.org/
2. SHA-256
3. Next.js

## Usage

1. Start the backend, on port 3000:
   ```bash
   cd backend
   npm start
   ```
2. In another terminal, start the frontend, on port 3001:
   ```bash
   cd frontend
   npm run dev -- -p 3001
   ```
3. Choose either Midjourney on Discord, ChatGPT or Stable Diffusion
4. Start your creative process to create your AI generated artwork
5. Once you finish, scroll the webpage up to your first prompt
6. Click on the ArtStamp extension, then on **Save and timestamp**
7. Keep the popup open until the download is ready, then follow the instructions

The backend also keeps a copy of each PDF and its certificate in `backend/storage`. Keep the PDF exactly as it is: any change to the file changes its hash, and it no longer matches the timestamp.

- NFT hash checking: https://testnet.xrpl.org/
- SHA-256 checksum online tool: https://emn178.github.io/online-tools/sha256_checksum.html

## Limitations

- Timestamps are recorded on the XRPL **Testnet**, which can be reset: they are for demonstration and not lasting evidence.
- Emoji and non-Latin characters are written in the PDF as their Unicode code point, for example `[U+1F431]`.
- The extension relies on the structure of the supported websites, and may need an update when they change.

## Tests

```bash
cd backend
npm test
```

## Note

The `frontend` folder is a submodule: [ArtStamp_Website](https://github.com/linnnnnnh/ArtStamp_Website), another repository of the owner of this project.
