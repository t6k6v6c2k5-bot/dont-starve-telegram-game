#!/bin/bash
# Реалістичні люди: Blender (bpy) + MPFB (MakeHuman). Моделі, шкіра, волосся, одяг: CC0. Обличчя faceunits01: перевірити ліцензію.
# S=робоча тека поза репозиторієм (~2 ГБ). Потім: BLENDER_USER_RESOURCES=$S/ext S=$S $S/v/bin/python make_body.py && … dress.py && … act.py
set -e; : "${S:?}"; H=$(cd "$(dirname "$0")"; pwd); mkdir -p $S/{dl/data,dl/env,test,ext/extensions/user_default/mpfb}
python3.13 -m venv $S/v; $S/v/bin/pip -q install bpy==5.3.1 numpy pillow
[ -d $S/dl/mp ] || { echo "Розпакувати MPFB 2.0.18 (extensions.blender.org/add-ons/mpfb) у $S/dl/mp"; exit 1; }
cp -r $S/dl/mp/. $S/ext/extensions/user_default/mpfb/
U=https://files.makehumancommunity.org
for p in makehuman_system_assets skins02 bodyparts05 hats01 glasses01 shirts01 hair01 eyebrows01; do curl -sSfL -o $S/dl/$p.zip $U/asset_packs/$p/${p}_cc0.zip & done
curl -sSfL -o $S/dl/faceunits.zip $U/functional/faceunits01.zip & curl -sSfL -o $S/dl/env/room.hdr https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/2k/lythwood_room_2k.hdr & wait
for z in $S/dl/*.zip; do case $z in *mpfb*) ;; *) unzip -qo $z -d $S/dl/data;; esac; done   # по черзі, не паралельно
$S/v/bin/python $H/bill.py $S/test/bill.png
