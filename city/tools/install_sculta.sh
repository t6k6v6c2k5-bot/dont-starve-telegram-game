#!/usr/bin/env sh
# Build the Sculta 3D modeling engine (https://github.com/wrong-nebula/sculta, GPL-3.0) used by tools/render3d.py.
set -e
DIR=${1:-$HOME/.cache/sculta}
[ -d "$DIR" ] || git clone --depth 1 https://github.com/wrong-nebula/sculta "$DIR"
(cd "$DIR" && cargo build --release -p sculta-cli)
echo "export SCULTA=$DIR/target/release/sculta"
