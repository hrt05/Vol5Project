import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export async function GET() {
  try {
    // public/audio ディレクトリのパスを解決
    const audioDirectory = path.join(process.cwd(), 'public/audio');

    // ディレクトリ内のファイル名を読み込む
    const filenames = fs.readdirSync(audioDirectory);

    // .wav ファイルのみをフィルタリング（他のファイルが混在する場合に備える）
    const wavFiles = filenames.filter(file => file.endsWith('.wav'));

    if (wavFiles.length === 0) {
      return NextResponse.json(
        { error: 'No wav files found in public/audio' },
        { status: 404 }
      );
    }

    // ファイル名のリストをJSONで返す
    return NextResponse.json(wavFiles);

  } catch (error) {
    console.error('Failed to read audio directory:', error);
    return NextResponse.json(
      { error: 'Failed to read audio directory' },
      { status: 500 }
    );
  }
}