import { NextRequest, NextResponse } from 'next/server';
import { spawn } from 'child_process';
import { access, mkdtemp, readFile, readdir, rm } from 'fs/promises';
import os from 'os';
import path from 'path';

export const runtime = 'nodejs';

const isValidYouTubeUrl = (url: string): boolean => {
  const patterns = [
    /^(https?:\/\/)?(www\.)?youtube\.com\/watch\?v=[\w-]+/,
    /^(https?:\/\/)?(www\.)?youtu\.be\/[\w-]+/,
    /^(https?:\/\/)?(www\.)?youtube\.com\/shorts\/[\w-]+/,
  ];
  return patterns.some((pattern) => pattern.test(url));
};

const fileExists = async (filePath: string) => {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
};

const findFfmpegLocation = async (): Promise<string | null> => {
  const envPath = process.env.PATH ?? '';
  const pathDirs = envPath.split(path.delimiter).filter(Boolean);
  const commonMacDirs = ['/opt/homebrew/bin', '/usr/local/bin'];
  const candidateDirs = [...new Set([...pathDirs, ...commonMacDirs])];

  for (const dir of candidateDirs) {
    const ffmpegPath = path.join(dir, 'ffmpeg');
    const ffprobePath = path.join(dir, 'ffprobe');

    if ((await fileExists(ffmpegPath)) && (await fileExists(ffprobePath))) {
      return dir;
    }
  }

  return null;
};

export async function POST(request: NextRequest) {
  try {
    const { url } = await request.json();

    if (!url || typeof url !== 'string') {
      return NextResponse.json({ error: 'YouTube URL is required' }, { status: 400 });
    }

    if (!isValidYouTubeUrl(url)) {
      return NextResponse.json({ error: 'Invalid YouTube URL' }, { status: 400 });
    }

    const titleOutput = await new Promise<string>((resolve, reject) => {
      const getTitleProcess = spawn('yt-dlp', ['--get-title', '--no-playlist', url]);
      let output = '';
      let errorOutput = '';

      getTitleProcess.stdout.on('data', (data: Buffer) => {
        output += data.toString();
      });

      getTitleProcess.stderr.on('data', (data: Buffer) => {
        errorOutput += data.toString();
      });

      getTitleProcess.on('close', (code) => {
        if (code !== 0) {
          reject(new Error(errorOutput.trim() || 'Failed to fetch video info'));
          return;
        }
        resolve(output.trim() || 'download');
      });

      getTitleProcess.on('error', () => {
        reject(new Error('yt-dlp process failed'));
      });
    });

    const sanitizedTitle = titleOutput
      .replace(/[^a-zA-Z0-9\s-]/g, '')
      .replace(/\s+/g, '_')
      .replace(/^_+|_+$/g, '') || 'download';

    const ffmpegLocation = await findFfmpegLocation();
    if (!ffmpegLocation) {
      return NextResponse.json(
        {
          error:
            'FFmpeg is required for MP3 conversion. Install it (macOS: `brew install ffmpeg`) and restart the Next.js server.',
        },
        { status: 500 }
      );
    }

    const tempDir = await mkdtemp(path.join(os.tmpdir(), 'mp3er-'));

    try {
      const outputTemplate = path.join(tempDir, 'audio.%(ext)s');

      await new Promise<void>((resolve, reject) => {
        const ytdlpProcess = spawn('yt-dlp', [
          '-f', 'bestaudio',
          '--no-playlist',
          '--ffmpeg-location', ffmpegLocation,
          '-x',
          '--audio-format', 'mp3',
          '--audio-quality', '192K',
          '-o', outputTemplate,
          url,
        ]);

        let errorOutput = '';

        ytdlpProcess.stderr.on('data', (data: Buffer) => {
          errorOutput += data.toString();
        });

        ytdlpProcess.on('close', (code) => {
          if (code !== 0) {
            reject(new Error(errorOutput.trim() || 'Download/conversion failed'));
            return;
          }
          resolve();
        });

        ytdlpProcess.on('error', () => {
          reject(new Error('yt-dlp process failed'));
        });
      });

      const files = await readdir(tempDir);
      const mp3File = files.find((file) => file.toLowerCase().endsWith('.mp3'));

      if (!mp3File) {
        return NextResponse.json({ error: 'MP3 file was not generated' }, { status: 500 });
      }

      const filePath = path.join(tempDir, mp3File);
      const buffer = await readFile(filePath);

      return new NextResponse(buffer, {
        status: 200,
        headers: {
          'Content-Type': 'audio/mpeg',
          'Content-Disposition': `attachment; filename="${sanitizedTitle}.mp3"`,
          'Content-Length': buffer.length.toString(),
        },
      });
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  } catch (error: any) {
    console.error('Conversion error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to convert video' },
      { status: 500 }
    );
  }
}
