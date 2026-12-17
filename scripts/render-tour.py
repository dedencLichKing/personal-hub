#!/usr/bin/env python3
"""Remove loading gaps, join the recorded tour, and add existing trailer music."""
import json
import os
from pathlib import Path
import subprocess

root = Path(__file__).resolve().parents[1]
work = Path(os.environ.get('TOUR_WORK_DIR', '/tmp/personal-hub-tour'))
shots = json.loads((work / 'shots.json').read_text())
duration = sum(s['end'] - s['start'] for s in shots)
selection = '+'.join(f"between(t,{s['start']:.3f},{s['end']:.3f})" for s in shots)
filters = (
    f"[0:v]select='{selection}',setpts=N/(25*TB),fps=30[footage];"
    "[3:v]fps=30,trim=duration=1,setpts=PTS-STARTPTS[cover];"
    "[footage][cover]overlay=eof_action=pass:repeatlast=0,"
    f"fade=t=out:st={duration-0.8:.3f}:d=0.8[v];"
    "[1:a]atrim=duration=44,aresample=48000,aformat=channel_layouts=stereo[a1];"
    "[2:a]aresample=48000,aformat=channel_layouts=stereo[a2];"
    "[a1][a2]acrossfade=d=3:c1=tri:c2=tri,"
    f"atrim=duration={duration:.3f},loudnorm=I=-19:TP=-2:LRA=10,"
    f"afade=t=in:st=0:d=1.2,afade=t=out:st={duration-2:.3f}:d=2[a]"
)
target = root / 'assets/video/website-tour.mp4'
subprocess.run([
    'ffmpeg', '-hide_banner', '-loglevel', 'warning', '-y',
    '-i', str(work / 'website-tour-raw.webm'),
    '-i', str(root / 'assets/video/rivaltide-trailer.mp4'),
    '-i', str(root / 'assets/video/tidebound-trailer.mp4'),
    '-loop', '1', '-i', str(root / 'assets/video/website-tour-poster.jpg'),
    '-filter_complex_threads', '2', '-filter_complex', filters,
    '-map', '[v]', '-map', '[a]', '-t', f'{duration:.3f}',
    '-c:v', 'libx264', '-preset', 'fast', '-crf', '21', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-ar', '48000', '-b:a', '192k', '-movflags', '+faststart',
    '-metadata', 'title=洛北有雨 · 游戏小窝 | 港湾杯 × 澜息 · 网站导览',
    str(target),
], check=True)
print(json.dumps({'file':str(target),'duration':duration,'chapters':len(shots)},ensure_ascii=False))
