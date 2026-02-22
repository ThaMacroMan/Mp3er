import { NextRequest, NextResponse } from "next/server";
import { spawn } from "child_process";
import { access, mkdtemp, readFile, readdir, rm } from "fs/promises";
import os from "os";
import path from "path";

export const runtime = "nodejs";

let conversionAvailableCache: { ok: boolean; at: number } | null = null;
const CACHE_MS = 60_000;

async function checkConversionAvailable(): Promise<boolean> {
  if (
    conversionAvailableCache &&
    Date.now() - conversionAvailableCache.at < CACHE_MS
  ) {
    return conversionAvailableCache.ok;
  }
  const hasFfmpeg = (await findFfmpegLocation()) !== null;
  const hasYtdlp = await new Promise<boolean>((resolve) => {
    const p = spawn(ytdlpCmd, ["--version"]);
    p.on("error", () => resolve(false));
    p.on("close", (code) => resolve(code === 0));
  });
  const ok = hasFfmpeg && hasYtdlp;
  conversionAvailableCache = { ok, at: Date.now() };
  return ok;
}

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

const isWindows = process.platform === "win32";
const exe = isWindows ? ".exe" : "";
const ytdlpCmd = isWindows ? "yt-dlp.exe" : "yt-dlp";

const findFfmpegLocation = async (): Promise<string | null> => {
  const envPath = process.env.PATH ?? "";
  const pathDirs = envPath.split(path.delimiter).filter(Boolean);
  const commonDirs = isWindows
    ? []
    : ["/opt/homebrew/bin", "/usr/local/bin"];
  const candidateDirs = [...new Set([...pathDirs, ...commonDirs])];

  for (const dir of candidateDirs) {
    const ffmpegPath = path.join(dir, `ffmpeg${exe}`);
    const ffprobePath = path.join(dir, `ffprobe${exe}`);

    if ((await fileExists(ffmpegPath)) && (await fileExists(ffprobePath))) {
      return dir;
    }
  }

  return null;
};

const YTDLP_UNAVAILABLE_MSG =
  "Conversion is not available on this server: yt-dlp (and ffmpeg) must be installed. Deploy on a VPS, Docker, or a host that includes these tools—typical serverless platforms (e.g. Vercel) do not.";

/** Optional cookie args for age-restricted / login-required videos. Set env YTDLP_COOKIES_FROM_BROWSER (e.g. chrome, edge, firefox) or YTDLP_COOKIES_FILE (path to cookies.txt). */
function getCookieArgs(): string[] {
  const args: string[] = [];
  const fromBrowser = process.env.YTDLP_COOKIES_FROM_BROWSER?.trim();
  if (fromBrowser) {
    args.push("--cookies-from-browser", fromBrowser);
  }
  const cookieFile = process.env.YTDLP_COOKIES_FILE?.trim();
  if (cookieFile) {
    args.push("--cookies", cookieFile);
  }
  return args;
}

function wrapSpawnReject(
  reject: (err: Error) => void,
  fallbackMessage: string,
) {
  return (err: NodeJS.ErrnoException) => {
    const message =
      err?.code === "ENOENT"
        ? YTDLP_UNAVAILABLE_MSG
        : err?.message || fallbackMessage;
    reject(new Error(message));
  };
}

export async function GET() {
  try {
    const available = await checkConversionAvailable();
    return NextResponse.json({
      conversionAvailable: available,
      ...(available ? {} : { reason: YTDLP_UNAVAILABLE_MSG }),
    });
  } catch {
    return NextResponse.json({
      conversionAvailable: false,
      reason: YTDLP_UNAVAILABLE_MSG,
    });
  }
}

export async function POST(request: NextRequest) {
  try {
    const { url } = await request.json();

    if (!url || typeof url !== "string") {
      return NextResponse.json(
        { error: "YouTube URL is required" },
        { status: 400 },
      );
    }

    if (!isValidYouTubeUrl(url)) {
      return NextResponse.json(
        { error: "Invalid YouTube URL" },
        { status: 400 },
      );
    }

    const cookieArgs = getCookieArgs();
    const titleOutput = await new Promise<string>((resolve, reject) => {
      const getTitleProcess = spawn(ytdlpCmd, [
        ...cookieArgs,
        "--get-title",
        "--no-playlist",
        url,
      ]);
      let output = "";
      let errorOutput = "";

      getTitleProcess.stdout.on("data", (data: Buffer) => {
        output += data.toString();
      });

      getTitleProcess.stderr.on("data", (data: Buffer) => {
        errorOutput += data.toString();
      });

      getTitleProcess.on("close", (code) => {
        if (code !== 0) {
          reject(new Error(errorOutput.trim() || "Failed to fetch video info"));
          return;
        }
        resolve(output.trim() || "download");
      });

      getTitleProcess.on(
        "error",
        wrapSpawnReject(reject, "yt-dlp process failed"),
      );
    });

    const sanitizedTitle =
      titleOutput
        .replace(/[^a-zA-Z0-9\s-]/g, "")
        .replace(/\s+/g, "_")
        .replace(/^_+|_+$/g, "") || "download";

    const ffmpegLocation = await findFfmpegLocation();
    if (!ffmpegLocation) {
      return NextResponse.json(
        {
          error:
            "FFmpeg is required for MP3 conversion. Install it (e.g. Windows: winget install Gyan.FFmpeg; macOS: brew install ffmpeg) and ensure it's on PATH. On hosted platforms (Vercel, etc.) use a VPS or Docker.",
        },
        { status: 503 },
      );
    }

    const tempDir = await mkdtemp(path.join(os.tmpdir(), "mp3er-"));

    try {
      const outputTemplate = path.join(tempDir, "audio.%(ext)s");

      await new Promise<void>((resolve, reject) => {
        const ytdlpProcess = spawn(ytdlpCmd, [
          ...cookieArgs,
          "-f",
          "bestaudio",
          "--no-playlist",
          "--ffmpeg-location",
          ffmpegLocation,
          "-x",
          "--audio-format",
          "mp3",
          "--audio-quality",
          "192K",
          "-o",
          outputTemplate,
          url,
        ]);

        let errorOutput = "";

        ytdlpProcess.stderr.on("data", (data: Buffer) => {
          errorOutput += data.toString();
        });

        ytdlpProcess.on("close", (code) => {
          if (code !== 0) {
            reject(
              new Error(errorOutput.trim() || "Download/conversion failed"),
            );
            return;
          }
          resolve();
        });

        ytdlpProcess.on(
          "error",
          wrapSpawnReject(reject, "yt-dlp process failed"),
        );
      });

      const files = await readdir(tempDir);
      const mp3File = files.find((file) => file.toLowerCase().endsWith(".mp3"));

      if (!mp3File) {
        return NextResponse.json(
          { error: "MP3 file was not generated" },
          { status: 500 },
        );
      }

      const filePath = path.join(tempDir, mp3File);
      const buffer = await readFile(filePath);

      return new NextResponse(buffer, {
        status: 200,
        headers: {
          "Content-Type": "audio/mpeg",
          "Content-Disposition": `attachment; filename="${sanitizedTitle}.mp3"`,
          "Content-Length": buffer.length.toString(),
        },
      });
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to convert video";
    const unavailable = message === YTDLP_UNAVAILABLE_MSG;
    console.error("Conversion error:", error);
    return NextResponse.json(
      { error: message },
      { status: unavailable ? 503 : 500 },
    );
  }
}
