# MP3ER

YouTube → MP3 converter (8-bit edition). Runs locally with yt-dlp + ffmpeg.

## Getting Started

**Requirements:** Node.js, and for conversion: yt-dlp + ffmpeg on PATH.

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser.

### Windows (no Git)

See **[SETUP-WINDOWS-NO-GIT.md](../SETUP-WINDOWS-NO-GIT.md)** in the repo root for: download ZIP, install Node/yt-dlp/ffmpeg, and creating `.env.local` (age-restricted videos) **without nano**:

- **PowerShell:** `New-Item .env.local -ItemType File -Force` then `notepad .env.local`
- **One-liner:** `"YTDLP_COOKIES_FROM_BROWSER=edge:Default" | Out-File -FilePath .env.local -Encoding utf8`
- **Cmd:** `type nul > .env.local` then `notepad .env.local`

Restart `npm run dev` after editing `.env.local`.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
