# fin.sh dir name : post in 4 parallel chunks -> concat -> subs -> mux
d=$1;o=$2;N=$(python3 -c "import sys;sys.path.insert(0,'$d');from tl import D;print(int(round(D*24)))")
for i in 0 1 2 3;do python3 post.py $d $((N*i/4)) $((N*(i+1)/4)) $d/c$i.mp4 & done;wait
for i in 0 1 2 3;do echo "file 'c$i.mp4'";done > $d/c.txt
python3 sub.py $d
ffmpeg -v error -y -f concat -i $d/c.txt -i $d/mix.wav -vf "scale=in_color_matrix=bt601:out_color_matrix=bt709,ass=$d/s.ass,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709" -c:v libx264 -crf 17 -preset medium -maxrate 8M -bufsize 16M -pix_fmt yuv420p -c:a aac -b:a 192k -shortest -movflags +faststart $o
