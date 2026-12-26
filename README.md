<h1 align="center">
  <br>
  <img src="artstamp B.svg" alt="ArtStamp" width="200"></a>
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

1. Clone the repository: `git clone git@github.com:linnnnnnh/ArtStamp.git`
2. Navigate to the project directory: `cd ArtStamp`
3. Install dependencies:
   a. `cd backend` -> `npm install`
   b. `cd frontend` -> `npm install`
4. Download and install the extension
   a. Go to https://www.google.com/intl/fr_fr/chrome/ and download Chrome
   b. In your Chrome explorer, click on Extensions button -> Manage the extensions
   c. Click on Upload unpacked extension -> choose the folder called Extension and upload it

 ## Technologies

 1. XRP Ledger: https://xrpl.org/
 2. SHA256
 3. NEXT.JS

## Usage

bash

1. `cd backend` 
```
node server.js
```
2. `cd frontend` 
```
npm run dev
```
3. Choose eather Midjourney on Discord, ChatGPT 4 or Stable Diffusion
4. Start your creative process to create your AI generated artwork
5. Once you finish, scroll the webpage up to your first prompt
6. Click on the extension you uploaded
7. Click on the button Save and timestamp
8. Follow the instructions

NFT hash checking: https://testnet.xrpl.org/
SHA256 checksum online tool: https://emn178.github.io/online-tools/sha256_checksum.html

## Note

The Frontend folder is a fork from another repo belonging to the owner of this project.
