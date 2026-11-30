import json,sys
def make(ep,starts,lines,end_pad=1.5,keys=[]):
    tl={'fps':30,'lines':[],'keys':keys}; k=0
    for text,chunks in lines:
        n=sum(c[1] for c in chunks); wt=starts[k:k+n]; k+=n
        tl['lines'].append({'text':text,'chunks':chunks,'wt':wt,'t0':round(wt[0]-0.15,2)})
    assert k==len(starts),(k,len(starts))
    tl['lines'][0]['t0']=0.0
    tl['duration']=round(starts[-1]+end_pad+0.6,2)
    for i,l in enumerate(tl['lines']): l['t1']=tl['lines'][i+1]['t0'] if i+1<len(tl['lines']) else tl['duration']
    json.dump(tl,open(f'{ep}/timeline.json','w'),ensure_ascii=False,indent=1); print(ep,'ok',tl['duration'])
