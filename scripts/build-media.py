#!/usr/bin/env python3
"""Create browser-ready trailers and a spoiler-free double feature. Originals stay intact."""
import json
import pathlib
import subprocess

ROOT = pathlib.Path(__file__).resolve().parents[1]
VIDEO = ROOT / "assets/video"
STILLS = ROOT / "assets/images/screenshots"


def ffmpeg(*args):
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "warning", "-y", *map(str, args)], check=True)


def main():
    STILLS.mkdir(parents=True, exist_ok=True)
    tide = VIDEO / "澜息-未寄出的信-58秒宣传片.mp4"
    rival = VIDEO / "HarborCup-Trailer-1080p.mp4"
    if not tide.exists():
        tide = VIDEO / "tidebound-trailer.mp4"
    if not rival.exists():
        rival = VIDEO / "rivaltide-trailer.mp4"
    for source, name, time in [
        (tide, "tidebound-world", 12.5), (tide, "tidebound-boss", 31.3),
        (rival, "rivaltide-match", 25), (rival, "rivaltide-lineup", 12.5),
    ]:
        ffmpeg("-ss", time, "-i", source, "-frames:v", 1, "-update", 1,
               "-vf", "scale=960:-2", "-q:v", 3, STILLS / f"{name}.jpg")

    encoding = ["-c:v", "libx264", "-preset", "fast", "-crf", "25", "-pix_fmt", "yuv420p",
                "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart"]
    for source, name in [(tide, "tidebound-trailer"), (rival, "rivaltide-trailer")]:
        target = VIDEO / f"{name}.mp4"
        if source != target:
            ffmpeg("-i", source, "-map", "0:v:0", "-map", "0:a:0", *encoding, target)

    # Keep the story premise and play footage; omit Tidebound's ending (37s onwards).
    # Both sources are 1080p30; normalize time bases and audio before a 0.8s dissolve.
    filters = (
        "[0:v]trim=start=1:end=37,setpts=PTS-STARTPTS,fps=30,format=yuv420p,settb=AVTB[v0];"
        "[1:v]trim=start=0:end=54,setpts=PTS-STARTPTS,fps=30,format=yuv420p,settb=AVTB[v1];"
        "[v0][v1]xfade=transition=fadeblack:duration=0.8:offset=35.2,"
        "fade=t=in:st=0:d=0.4,fade=t=out:st=88.4:d=0.8[v];"
        "[0:a]atrim=start=1:end=37,asetpts=PTS-STARTPTS,aresample=48000,"
        "aformat=channel_layouts=stereo,afade=t=in:st=0:d=0.4[a0];"
        "[1:a]atrim=start=0:end=54,asetpts=PTS-STARTPTS,aresample=48000,"
        "aformat=channel_layouts=stereo[a1];"
        "[a0][a1]acrossfade=d=0.8:c1=tri:c2=tri,"
        "loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=out:st=88.4:d=0.8[a]"
    )
    ffmpeg("-i", tide, "-i", rival, "-filter_complex_threads", 2,
           "-filter_complex", filters, "-map", "[v]", "-map", "[a]",
           *encoding, "-metadata", "title=洛北有雨 · 双游记 | 澜息 × 港湾杯", VIDEO / "double-feature.mp4")
    print(json.dumps({"double_feature_seconds": 89.2, "resolution": "1920×1080", "fps": 30}, ensure_ascii=False))


if __name__ == "__main__":
    main()
