#!/bin/sh
# Rebuilds the launch film: picture (headless Chrome), sound (numpy), mux. Run from v2/launch.
# Needs ../dist (npm run build in v2), node, python with numpy, and FFMPEG pointing at ffmpeg.
set -e
: "${FFMPEG:=ffmpeg}"
SECONDS_LONG=24
mkdir -p work out
node render.mjs work/picture.mp4 $SECONDS_LONG
python sound.py work/picture.marks.json work/sound.wav $SECONDS_LONG
# fixed gain (sound.py lands near -15.2 LUFS, peak -3.1 dBFS): about -14 LUFS, true peak under -1 dBTP.
# Not loudnorm: in one pass it rides the gain and lifts the final fade.
"$FFMPEG" -y -loglevel error -i work/picture.mp4 -i work/sound.wav -c:v copy \
  -af "volume=1.2dB" -c:a aac -b:a 256k -shortest -movflags +faststart out/recall-launch.mp4
echo out/recall-launch.mp4
