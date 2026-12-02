// Герой «Вітьок»: мягкие «рисованные» формы + фильтр дрожащего маркерного контура (#wob).
// Эмоции и позы — параметрами; seed фильтра меняем по кадрам → «живые» линии в анимации.
const WOB = seed => `<filter id="wob${seed}" x="-20%" y="-20%" width="140%" height="140%">
 <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="${seed}"/>
 <feDisplacementMap in="SourceGraphic" scale="7"/></filter>`;
function vitok({x=0,y=0,s=1,mouth='smirk',brows='flat',eyes='half',arm='down',seed=1,flip=false,look=0,lookY=0,hoodUp=false,glasses=false,glassesY=0,armR='down',hold='none',rot=0}={}){
  const K='stroke="#141414" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"';
  const skin='#f6cfa6', hood='#3c9a6e', jeans='#47608f';
  const limb=(d,c)=>`<path d="${d}" fill="none" stroke="#141414" stroke-width="44" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${c}" stroke-width="29" stroke-linecap="round"/>`;
  const hand=(cx,cy)=>`<path d="M${cx-18} ${cy} q-4 -26 16 -24 q22 2 18 26 q-4 22 -18 20 q-16 -2 -16 -22z" fill="${skin}" ${K}/>`;
  const mouths={
    smirk:`<path d="M-34 66 Q-4 80 30 50 Q36 46 40 52" fill="none" ${K}/>`,
    open:`<path d="M-26 52 Q0 44 26 54 Q30 92 0 94 Q-30 92 -26 52Z" fill="#8c2b2b" ${K}/><path d="M-12 84 q12 -8 24 0" fill="#e86a6a" stroke="none"/>`,
    shock:`<path d="M-12 56 q12 -8 24 0 q6 30 -12 34 q-18 -4 -12 -34z" fill="#3b0d0d" ${K}/>`,
    grin:`<path d="M-38 50 Q0 58 38 48 Q30 96 0 96 Q-30 96 -38 50Z" fill="#fff" ${K}/><path d="M-30 62 Q0 70 32 60" fill="none" stroke="#141414" stroke-width="5"/>`};
  const browsD={
    flat:`<path d="M-56 -4 q18 -8 36 -2 M20 -8 q18 -4 34 6" fill="none" ${K} stroke-width="10"/>`,
    up:`<path d="M-56 -6 q16 -24 36 -14 M20 -20 q20 -10 34 12" fill="none" ${K} stroke-width="10"/>`,
    angry:`<path d="M-56 -20 q20 8 38 18 M18 -2 q20 -10 38 -18" fill="none" ${K} stroke-width="10"/>`};
  const eyesD={
    half:`<path d="M-50 20 q14 -14 30 0 q-14 14 -30 0z M20 18 q16 -14 32 2 q-16 12 -32 -2z" fill="#fff" ${K} stroke-width="6"/><circle cx="${-31+look*8}" cy="${21+lookY*5}" r="6" fill="#141414"/><circle cx="${40+look*8}" cy="${19+lookY*5}" r="6" fill="#141414"/><path d="M-52 14 q16 -6 32 2 M18 12 q18 -6 36 4" fill="none" ${K} stroke-width="6"/>`,
    closed:`<path d="M-52 20 q18 10 34 0 M18 18 q18 10 34 0" fill="none" ${K} stroke-width="7"/>`,
    wide:`<ellipse cx="-34" cy="18" rx="20" ry="23" fill="#fff" ${K} stroke-width="6"/><ellipse cx="36" cy="16" rx="19" ry="22" fill="#fff" ${K} stroke-width="6"/><circle cx="${-32+look*9}" cy="${20+lookY*8}" r="6" fill="#141414"/><circle cx="${34+look*9}" cy="${18+lookY*8}" r="6" fill="#141414"/>`};
  const armL = arm==='up'
    ? limb('M-66 170 C-120 150 -150 90 -128 30', hood)+hand(-126,20)
    : limb('M-66 170 C-100 220 -104 270 -92 310', hood)+hand(-92,318);
  return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${flip?-s:s} ${s})" ${seed?`filter="url(#wob${seed})"`:''}>
  ${limb('M-26 330 C-34 380 -40 420 -44 460', jeans)}${limb('M26 330 C34 380 42 420 50 458', jeans)}
  <path d="M-86 470 q-6 -26 30 -26 q30 0 34 22 q2 10 -10 10 h-46 q-8 0 -8 -6z" fill="#fff" ${K}/>
  <path d="M28 468 q-4 -26 32 -24 q30 2 32 24 q0 8 -10 8 h-46 q-8 0 -8 -8z" fill="#fff" ${K}/>
  ${armL}
  <path d="M-62 150 C-110 200 -100 320 -76 346 C-30 366 40 364 78 344 C104 300 108 200 62 150 C30 128 -30 128 -62 150Z" fill="${hood}" ${K}/>
  <path d="M-30 262 q30 -8 62 0 q4 22 -2 34 q-28 6 -58 0 q-6 -14 -2 -34z" fill="#348a61" ${K} stroke-width="6"/>
  <path d="M-12 146 q-6 26 -2 48 M14 146 q8 24 2 46" fill="none" stroke="#f3f3f3" stroke-width="6" stroke-linecap="round"/>
  ${armR==='up' ? (hold==='bread' ? `<g transform="translate(132 -10) rotate(-25)"><path d="M-26 -120 C-40 -60 -30 60 -10 110 C10 130 34 110 30 60 C26 -10 20 -90 -2 -126 C-10 -136 -22 -132 -26 -120Z" fill="#e0a54a" ${K}/><path d="M-16 -70 q14 -8 26 2 M-14 -20 q14 -8 28 2 M-12 30 q14 -8 30 2" fill="none" stroke="#a8692a" stroke-width="6" stroke-linecap="round"/></g>` : '') + limb('M66 170 C112 140 140 80 130 24', hood)+hand(130,16) : limb('M66 170 C100 220 104 270 94 310', hood)+hand(96,318)}
  ${hoodUp ? `<path d="M-112 30 C-120 -90 -50 -126 4 -124 C70 -122 122 -86 112 30 C106 110 60 150 0 150 C-60 150 -104 110 -112 30Z" fill="#348a61" ${K}/>` : ''}<path d="M-80 10 C-92 -70 -40 -78 0 -76 C60 -76 92 -50 86 20 C84 90 44 128 0 128 C-50 128 -78 80 -80 10Z" fill="${skin}" ${K}/>
  <path d="M-82 30 q-24 -6 -20 20 q4 20 22 10 M84 28 q24 -6 20 20 q-4 20 -22 10" fill="${skin}" ${K} stroke-width="6"/>
  <path d="M-70 62 C-60 110 -20 126 2 126 C40 126 70 100 76 60 C60 96 40 108 4 110 C-30 110 -56 96 -70 62Z" fill="#b98d66" opacity=".45"/>
  ${hoodUp ? `<path d="M-92 -10 C-80 -96 80 -100 92 -10 C60 -60 -60 -60 -92 -10Z" fill="#348a61" ${K}/>` : `<path d="M-86 -6 C-92 -80 -30 -100 4 -98 C60 -96 96 -70 88 -8 C40 -18 -40 -18 -86 -6Z" fill="#ffd21f" ${K}/>
  <path d="M56 -22 C90 -40 126 -34 138 -14 C112 -4 84 -4 62 -6Z" fill="#ffd21f" ${K}/>`}
  ${eyesD[eyes]}${browsD[brows]}${glasses ? `<g transform="translate(0 ${glassesY})"><path d="M-62 6 q0 -12 14 -12 h34 q12 0 12 12 q0 24 -30 24 q-30 0 -30 -24z M12 4 q0 -12 14 -12 h34 q12 0 12 12 q0 24 -30 24 q-30 0 -30 -24z" fill="#141414" ${K} stroke-width="5"/><path d="M-12 2 q12 -8 24 0" fill="none" ${K} stroke-width="5"/><path d="M-50 0 l14 0 M24 -2 l14 0" stroke="#fff" stroke-width="5" stroke-linecap="round"/></g>` : ''}
  <path d="M-2 28 q-12 18 6 22" fill="none" ${K} stroke-width="6"/>
  ${mouths[mouth]}
 </g>`;
}
if (typeof module!=='undefined') module.exports={vitok,WOB};
