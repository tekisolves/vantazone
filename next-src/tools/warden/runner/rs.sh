cd /home/claude/w
s(){ o=$1;shift; python3 crewshot.py /tmp/$o "$@" 2>&1 | grep -E "Error|REND|line [0-9]"; }
p(){ PK=$3 python3 paint_crew.py /tmp/$1.exr G_$1.jpg sheet $2; }
export FACE="browDownL:-.6,browDownR:-.6,browIn:.55,smileL:.42,smileR:.32,squintL:.1,squintR:.1,frownL:-.3,frownR:-.3"
f(){ python3 runner_fig.py "$@" 2>&1 | grep -E "Error|SAVED|CAPE|TIP|line [0-9]"; }
