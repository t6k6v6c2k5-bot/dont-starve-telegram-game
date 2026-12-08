#!/bin/bash
# ep39 finishing: 540x960 frames -> lanczos x2 -> overlays -> H.264 + AAC; QA frames and contact sheet.
# usage: ./finish.sh FRAMES_DIR MUSIC_WAV
set -e
cd "$(dirname "$0")"
FR="$1"; MUS="$2"; OUT=out
ffmpeg -v error -y -framerate 30 -i "$FR/f%04d.png" -loop 1 -framerate 30 -i $OUT/ovl_hook.png -loop 1 -framerate 30 -i $OUT/ovl_end.png -i "$MUS" \
  -filter_complex "[0:v]scale=1080:1920:flags=lanczos,format=rgb24[bg];\
[1:v]format=rgba,fade=t=out:st=2.18:d=0.32:alpha=1[h];\
[2:v]format=rgba,fade=t=in:st=12.4:d=0.4:alpha=1[e];\
[bg][h]overlay=0:0:shortest=1[a];[a][e]overlay=0:0:shortest=1,format=yuv420p[v]" \
  -map "[v]" -map 3:a -r 30 -c:v libx264 -preset slow -crf 21 -maxrate 22M -bufsize 44M -profile:v high -pix_fmt yuv420p -movflags +faststart \
  -c:a aac -b:a 192k -ar 48000 -shortest $OUT/ep39_final.mp4
mkdir -p $OUT/qa
for t in 0 1.10 2.30 6.25 10.30 14.00 16.30 17.50; do
  ffmpeg -v error -y -ss $t -i $OUT/ep39_final.mp4 -frames:v 1 -vf scale=360:640:flags=lanczos $OUT/qa/t$(printf '%05.2f' $t).jpg
done
ffmpeg -v error -y -pattern_type glob -i "$OUT/qa/t*.jpg" -vf "tile=4x2:padding=6:color=black" -frames:v 1 $OUT/sheet.jpg
ffprobe -v error -show_entries format=duration:stream=codec_name,width,height,r_frame_rate -of compact $OUT/ep39_final.mp4
