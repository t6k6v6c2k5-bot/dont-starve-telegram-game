#!/bin/bash
# Реалістичні люди: Blender (bpy) + MPFB (MakeHuman). Моделі, шкіра, волосся, одяг, міміка: CC0.
# S=робоча тека поза репозиторієм (~2 ГБ) bash setup.sh
set -eo pipefail; : "${S:?}"; export S; H=$(cd "$(dirname "$0")"; pwd); R=$S/ext/extensions/user_default/mpfb; mkdir -p $S/{dl/z,dl/data,dl/env,test,bp} $R
g(){ curl -sSfL --retry 4 -o "$1" "$2"; }
U=https://files.makehumancommunity.org; pids=()
(python3.13 -m venv $S/v; $S/v/bin/pip -q install --extra-index-url https://download.blender.org/pypi/ bpy==5.3.1 numpy pillow) & pids+=($!)
for p in makehuman_system_assets skins02 bodyparts05 hats01 glasses01 shirts01 hair01 eyebrows01; do g $S/dl/z/$p.zip $U/asset_packs/$p/${p}_cc0.zip & pids+=($!); done
g $S/dl/z/faceunits.zip $U/functional/faceunits01.zip & pids+=($!)
g $S/dl/env/room.hdr https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/2k/lythwood_room_2k.hdr & pids+=($!)
M=c075b3e9b94b8e5556a5f03f4653602d02ea306de08126e8f55ed6dee28a2dad
g $S/dl/mpfb.zip https://extensions.blender.org/download/sha256:$M/add-on-mpfb-v2.0.18.zip & pids+=($!)
for p in ${pids[@]}; do wait $p; done
echo "$M  $S/dl/mpfb.zip" | sha256sum -c -
unzip -qo $S/dl/mpfb.zip -d $S/bp; I=$(find $S/bp -name blender_manifest.toml | head -1); cp -r "$(dirname "$I")"/. $R/
for z in $S/dl/z/*.zip; do unzip -qo $z -d $S/dl/data; done   # по черзі, не паралельно
export BLENDER_USER_RESOURCES=$S/ext; cd $H; P=$S/v/bin/python
$P bill.py $S/test/bill.png; $P make_body.py >$S/test/body.log 2>&1; $P dress.py >$S/test/dress.log 2>&1
ls -la $S/test/b.blend; echo SETUP_OK
