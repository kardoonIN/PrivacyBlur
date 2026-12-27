# PrivacyBlur

Cover private details in screenshots before sharing them. Open a PNG, JPEG or WebP, review suggested masks, draw over anything the scanner missed and export a flattened PNG.

**[Open PrivacyBlur](https://kardoonin.github.io/PrivacyBlur/)** · [Report a bug with fictional data](https://github.com/kardoonIN/PrivacyBlur/issues/new)

![PrivacyBlur editing a fictional boarding pass](preview.png)

## Try it

1. Hold **Hold to reveal** on the fictional boarding pass to compare the original and the redacted preview.
2. Open, paste or drop your own screenshot. A new image replaces the current edits.
3. Select **Detect sensitive data** to look for QR codes and English text patterns. For a repeated name or project code, expand **Also find a name or phrase** before scanning. Each recognized line containing that phrase gets a mask. Matching ignores case. Review the checked areas. Detection can miss private details or cover too much.
4. Draw a rectangle over anything else. Use **Add by coordinates** for exact pixel boundaries. Zoom with + and −, and select the percentage to fit the image.
5. Choose **Solid** for private data. Check the result and export a PNG or copy to the clipboard.

**Clear image** returns to the sample and resets edit history. This leaves your original files, downloads and system clipboard alone. **Copy tool link** copies only the public app address. Use [Give feedback](https://github.com/kardoonIN/PrivacyBlur/issues/new/choose) to report missed patterns with fictional data.

Press D to draw, H to pan, Ctrl/Command+Z to undo and Ctrl/Command+Shift+Z to redo.

## Privacy and limits

Image processing runs in the tab. The site downloads its own scripts and, on first scan, the English OCR model and worker from the same host. There is no image upload endpoint, analytics script or saved edit history across reloads. Your browser and hosting provider still handle normal requests for site files. Copied images may sync through your system clipboard.

Solid masks overwrite pixels in the exported image. Blur and pixelation can leave details recognizable. Verify the saved image, particularly edges and any repeated information. The original file remains unchanged.

The scanner looks for email addresses, phone and card-like numbers, IPv4 addresses, some US street addresses, labeled passwords and common key formats. It covers matching lines and looks for up to eight QR codes. It cannot reliably recognize unlabeled secrets, handwriting, faces or every address format. Small text in large images can be missed. Limits are 32 MiB, 24 megapixels and 12,000 pixels per side.

## Run locally

Use Node.js 24 and npm. For local development run `npm ci` and `npm run dev`. For a production build and browser tests run the following from a fresh checkout.

```sh
npm ci
npm run build
npx playwright install chromium
npm test
```

Serve the contents of `dist/` with a static HTTP server. Use HTTPS or localhost for clipboard support. To run without internet access, build first and serve the local copy. No API keys are required.

Tests exercise recognition, keyboard and pointer controls, synthetic clipboard events, PNG pixel values, responsive layout and browser requests. Use fictional examples when filing issues.

## License

MIT. The app uses Tesseract.js and its English data, jsQR, QRCode and Lucide icons. Build-time license notices are included in [the deployed site](https://kardoonin.github.io/PrivacyBlur/ocr/notices.txt).
