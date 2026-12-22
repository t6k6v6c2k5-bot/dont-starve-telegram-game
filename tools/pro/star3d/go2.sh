for w in 0 1 2; do node render.cjs 1 24 out $w 3 & done; wait
ffmpeg -v error -y -framerate 24 -i out/%05d.jpg -i mix.wav -vf "ass=s.ass" -c:v libx264 -preset medium -crf 20 -maxrate 7500k -bufsize 14M -pix_fmt yuv420p -c:a aac -b:a 192k -shortest -movflags +faststart final.mp4 && echo ALLDONE
