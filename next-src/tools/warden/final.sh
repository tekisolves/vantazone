cd /home/claude/w
s(){ o=$1;shift; python3 crewshot.py /tmp/$o "$@" 2>&1 | grep -E "Error|REND|line [0-9]"; }
p(){ PK=$3 python3 paint_crew.py /tmp/$1.exr G_$1.jpg sheet $2; }
s vt .8 22 3.25 2.56 1.20 voice_duty:-1.05:0 voice_duty:.02:-90 voice_duty:1.08:180; p vt 1.02 1.4
s vf 2.3 24 .62 .60 1.66 voice_duty:0:-24; p vf 1.10 1.0
s vst 1.9 18 .50 .78 1.98 voice_duty:.27:0; p vst 1.04 1.1
s vbd 1.9 18 .56 .78 1.10 voice_duty:.02:0; p vbd 1.04 1.1
s vk .8 22 1.05 2.02 .96 voice_casual:0:-16; p vk 1.05 1.4
s vkd 1.9 18 .66 .60 1.16 voice_casual:0:-10; p vkd 1.04 1.1
s ve .8 22 1.80 2.34 1.11 voice_edge_A:0:0; p ve 1.02 1.4
s vp .8 22 2.6 2.56 1.20 ../c:-.58:0 voice_duty:.62:0; p vp 1.02 1.4
echo FINALOK
