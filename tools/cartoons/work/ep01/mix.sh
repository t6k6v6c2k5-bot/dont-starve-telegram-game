#!/bin/bash
# Сведение звука эп.01 под anim.html (тайминги совпадают с render(t)). Выход: out.mp4
set -e; cd "$(dirname "$0")"
ffmpeg -v error -y -i frames.mp4 \
 -i narrator.mp3 -i narrator.mp3 -i mom.mp3 \
 -i sfx/door.mp3 -i sfx/doc.mp3 -i sfx/tiptoe.mp3 -i sfx/tiptoe.mp3 -i sfx/whoosh.mp3 -i sfx/whoosh.mp3 \
 -i sfx/pings.mp3 -i sfx/tension.mp3 -i sfx/growl.mp3 -i sfx/brakes.mp3 -i sfx/growl.mp3 -i sfx/whoosh.mp3 \
 -i sfx/fanfare.mp3 -i sfx/shock.mp3 -filter_complex "
 [1]atrim=0:26.5,afade=t=out:st=26.3:d=0.2,volume=1.0[nA];
 [2]atrim=26.75,asetpts=PTS-STARTPTS,adelay=29200|29200,volume=1.0[nB];
 [3]adelay=33400|33400,volume=1.15[mom];
 [4]volume=0.5[door];
 [5]atrim=0:19.8,afade=t=in:d=0.6,afade=t=out:st=18.6:d=1.2,volume=0.28[doc];
 [6]adelay=8800|8800,volume=0.45[tt1];[7]adelay=11200|11200,volume=0.45[tt2];
 [8]adelay=14000|14000,volume=0.6[wh1];[9]adelay=15450|15450,volume=0.4[wh2];
 [10]adelay=15950|15950,volume=0.65[ping];
 [11]afade=t=in:d=0.3,afade=t=out:st=7.2:d=0.8,adelay=19500|19500,volume=0.6[ten];
 [12]adelay=20950|20950,volume=0.95[gr1];
 [13]atrim=5.5:9.8,asetpts=PTS-STARTPTS,afade=t=out:st=3.6:d=0.7,adelay=23400|23400,volume=0.9[brk];
 [14]adelay=26250|26250,volume=0.7[gr2];
 [15]adelay=28150|28150,volume=0.5[wh3];
 [16]adelay=29000|29000,volume=0.3[fan];
 [17]adelay=34980|34980,volume=0.9[shk];
 [nA][nB][mom][door][doc][tt1][tt2][wh1][wh2][ping][ten][gr1][brk][gr2][wh3][fan][shk]amix=inputs=17:normalize=0:duration=longest,atrim=0:38.5,loudnorm=I=-15:TP=-1.5:LRA=11[a]" \
 -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 192k -ar 48000 -shortest out.mp4
ffprobe -v error -show_entries format=duration -of csv=p=0 out.mp4
