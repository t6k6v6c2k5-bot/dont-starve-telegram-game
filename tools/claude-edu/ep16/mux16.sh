#!/bin/bash
# ep16 audio: voice hook (0–5.4 s) over music bed (louder after voice), fade out at end. Run from claude-edu: bash ep16/mux16.sh
D=11.0
ffmpeg -y -loglevel error -i ep16/out/silent.mp4 -i ep16/out/voice.mp3 -i ../pro/music.mp3 -filter_complex "[1:a]aresample=48000,apad,atrim=0:$D[v];[2:a]aresample=48000,atrim=0:$D,asetpts=PTS-STARTPTS,volume='if(lt(t,5.4),0.10,0.17)':eval=frame,afade=t=in:d=0.3,afade=t=out:st=9.9:d=1.1[m];[v][m]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-14.5:TP=-2:LRA=11,aresample=48000,volume=1.28,alimiter=limit=0.82:level=false,atrim=0:$D[a]" -map 0:v -map "[a]" -c:v copy -c:a aac -ar 48000 -ac 2 -b:a 192k -t $D ep16/out/ep16_final.mp4
ffmpeg -i ep16/out/ep16_final.mp4 -af ebur128=peak=true -f null - 2>&1 | grep -E "I:|Peak:" | tail -2
