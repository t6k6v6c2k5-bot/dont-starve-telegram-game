#!/bin/bash
# кадры frames/ + mix.wav + subs.ass → hlib3d.mp4
ffmpeg -y -v error -framerate 24 -i frames/%05d.jpg -i mix.wav -vf "scale=1080:1920:flags=lanczos,unsharp=5:5:0.45:5:5:0,ass=subs.ass,format=yuv420p" -af loudnorm=I=-15:TP=-1.2:LRA=11 -ar 48000 -c:v libx264 -crf 19 -preset slow -c:a aac -b:a 192k -t 50 -movflags +faststart hlib3d.mp4
