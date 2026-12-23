#!/bin/bash
# Доделать ep27 после генерации: s1..s4.jpg в ep27/, озвучка в ep27/out/voice.mp3.
set -e
cd /home/user/dont-starve-telegram-game/tools/claude-edu/ep27
T=/home/user/dont-starve-telegram-game/tools
[ -f words.json ] || python3 $T/cartoons/words.py out/voice.mp3 ru > words.json   # число слов должно быть 45 — поправить вручную
$T/promptik-bot/.venv/bin/python $T/cartoons/story_build.py spec.json
ffmpeg -y -v error -i out/ep27_raw.mp4 -i out/overlay_hook.png \
  -filter_complex "[0:v][1:v]overlay=0:0:enable='lt(t,3)',format=yuv420p[v]" -map '[v]' -map 0:a \
  -c:v libx264 -preset medium -crf 20 -r 30 -c:a aac -b:a 160k -movflags +faststart out/ep27_final.mp4
for t in 0 1.5 4 8 12 16; do ffmpeg -y -v error -ss $t -i out/ep27_final.mp4 -frames:v 1 out/f_$t.jpg; done
ffprobe -v error -show_entries format=duration:stream=width,height,r_frame_rate,codec_name -of csv=p=0 out/ep27_final.mp4
