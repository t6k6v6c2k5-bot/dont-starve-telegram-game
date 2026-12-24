# waits for the night render, then renders space and New Year
cd "$(dirname "$0")"
while [ -z "$(grep done n/run.out)" ];do sleep 20;done
bash run.sh space k "k1 k2 k3 k4 k5 k6" > k/run.out 2>&1
bash run.sh ny y "y1 y2 y3 y4 y5" > y/run.out 2>&1
