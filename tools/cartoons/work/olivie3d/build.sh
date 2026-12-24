#!/bin/bash
# з папки work: olivie3d/build.sh → olivie3d/olivie3d.mp4
cd "$(dirname "$0")" && ffmpeg -y -v error -framerate 24 -i frames/%05d.jpg -i mix.wav -vf "scale=1080:1920:flags=lanczos,hqdn3d=1.2:1:3:3,unsharp=5:5:0.4:5:5:0,ass=subs.ass,format=yuv420p" -af loudnorm=I=-15:TP=-2:LRA=11 -ar 48000 -c:v libx264 -crf 23 -maxrate 7500k -bufsize 15M -preset slow -c:a aac -b:a 256k -t 48 -movflags +faststart olivie3d.mp4
