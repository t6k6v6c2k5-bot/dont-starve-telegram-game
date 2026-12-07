# restore punctuation from script.txt into words.json (edge-tts word boundaries strip it)
import json,re,sys
d=sys.argv[1]
toks=[t for t in re.findall(r"[\w\-]+[^\w\s]*",re.sub(r'\s+—','—',open(d+'/script.txt').read())) ]
W=json.load(open(d+'/words.json'))
ws=W["words"]; j=0
for w in ws:
    while j<len(toks) and re.sub(r"[^\w\-]","",toks[j]).lower()!=w["text"].lower(): j+=1
    if j<len(toks): w["text"]=toks[j].replace("—"," —"); j+=1
json.dump(W,open(d+'/words.json','w'),ensure_ascii=False)
print(" ".join(w["text"] for w in ws))
