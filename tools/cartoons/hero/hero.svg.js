// Герой «Вітьок»: SVG из простых фигур, эмоции параметрами. Используется и в эскизе, и в будущей анимации.
function vitok({x=0,y=0,s=1,mouth='smirk',brows='flat',eyes='half',arm='down'}={}){
  const O='stroke="#111" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"';
  const mouths={smirk:'<path d="M-30 62 Q5 78 34 54" fill="none" '+O+'/>',
    open:'<ellipse cx="0" cy="66" rx="24" ry="18" fill="#7a1f1f" '+O+'/><path d="M-16 56 h32" stroke="#fff" stroke-width="6"/>',
    shock:'<ellipse cx="0" cy="70" rx="14" ry="20" fill="#3b0d0d" '+O+'/>',
    grin:'<path d="M-34 52 Q0 92 34 52 Z" fill="#fff" '+O+'/>'};
  const browsD={flat:'<path d="M-52 -6 h34 M18 -6 h34" '+O+' stroke-width="9"/>',
    up:'<path d="M-52 -2 Q-35 -22 -18 -10 M18 -10 Q35 -22 52 -2" fill="none" '+O+' stroke-width="9"/>',
    angry:'<path d="M-52 -16 L-16 -2 M16 -2 L52 -16" '+O+' stroke-width="9"/>'};
  const eyesD={half:'<ellipse cx="-34" cy="18" rx="15" ry="13" fill="#fff" '+O+'/><ellipse cx="34" cy="18" rx="15" ry="13" fill="#fff" '+O+'/><circle cx="-30" cy="22" r="6" fill="#111"/><circle cx="38" cy="22" r="6" fill="#111"/><path d="M-50 12 h32 M18 12 h32" '+O+'/>',
    wide:'<circle cx="-34" cy="18" r="19" fill="#fff" '+O+'/><circle cx="34" cy="18" r="19" fill="#fff" '+O+'/><circle cx="-34" cy="18" r="5" fill="#111"/><circle cx="34" cy="18" r="5" fill="#111"/>'};
  const armD={down:'<path d="M-70 190 Q-95 260 -80 320" fill="none" '+O+' stroke="#111" stroke-width="40"/><path d="M-70 190 Q-95 260 -80 320" fill="none" stroke="#2f7d5b" stroke-width="28" stroke-linecap="round"/>',
    up:'<path d="M-70 190 Q-140 120 -120 40" fill="none" stroke="#111" stroke-width="40" stroke-linecap="round"/><path d="M-70 190 Q-140 120 -120 40" fill="none" stroke="#2f7d5b" stroke-width="28" stroke-linecap="round"/><circle cx="-120" cy="30" r="20" fill="#f2c9a0" '+O+'/>'};
  return `<g transform="translate(${x} ${y}) scale(${s})">
  <!-- ноги, кроссовки -->
  <rect x="-55" y="330" width="42" height="140" rx="12" fill="#3a4a6b" ${O}/><rect x="13" y="330" width="42" height="140" rx="12" fill="#3a4a6b" ${O}/>
  <path d="M-70 470 h62 v-8 q0-14-20-14 h-30 q-14 0-14 14 z" fill="#fff" ${O}/><path d="M8 470 h62 v-8 q0-14-20-14 h-30 q-14 0-14 14 z" fill="#fff" ${O}/>
  <!-- худи -->
  <path d="M-80 150 Q-95 340 -70 345 H70 Q95 340 80 150 Q60 128 0 126 Q-60 128 -80 150 Z" fill="#2f7d5b" ${O}/>
  <path d="M-34 250 h68 v40 h-68 z" fill="#28694d" ${O} stroke-width="5"/>
  <path d="M-12 140 l-4 50 M12 140 l4 50" stroke="#eee" stroke-width="5" stroke-linecap="round"/>
  ${armD[arm]}
  <path d="M70 190 Q95 260 80 320" fill="none" stroke="#111" stroke-width="40" stroke-linecap="round"/><path d="M70 190 Q95 260 80 320" fill="none" stroke="#2f7d5b" stroke-width="28" stroke-linecap="round"/>
  <!-- голова -->
  <ellipse cx="0" cy="30" rx="86" ry="96" fill="#f2c9a0" ${O}/>
  <ellipse cx="-88" cy="34" rx="12" ry="20" fill="#f2c9a0" ${O}/><ellipse cx="88" cy="34" rx="12" ry="20" fill="#f2c9a0" ${O}/>
  <!-- щетина -->
  <path d="M-70 60 Q0 140 70 60 Q60 118 0 126 Q-60 118 -70 60 Z" fill="#c9a07a" opacity=".55"/>
  <!-- кепка задом наперёд -->
  <path d="M-84 -10 Q-80 -92 0 -94 Q80 -92 84 -10 Z" fill="#f4d000" ${O}/>
  <path d="M60 -30 Q120 -36 132 -12 Q100 -6 70 -8 Z" fill="#f4d000" ${O}/>
  <path d="M-70 -14 h140" ${O}/>
  ${eyesD[eyes]}${browsD[brows]}
  <path d="M-4 30 Q-10 48 6 50" fill="none" ${O} stroke-width="5"/>
  ${mouths[mouth]}
 </g>`;
}
if (typeof module!=='undefined') module.exports={vitok};
