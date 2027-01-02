cd /home/claude/w
p(){ python3 paint_base.py /tmp/$Q$1.exr /tmp/$Q$1.jpg $2 $3 $4 $5 2>&1 | grep -v jpg; }
Q=${Q:-b_}
OPEN=1 CLOUD=.84 p low dusk .8 900 1.05; p hall inside .5 90 1.3; p signal day .62 130 1; p post day .55 110 1; p ember day .3 170 1; p keep dusk .2 190 1.1; p stop day .5 60 1
