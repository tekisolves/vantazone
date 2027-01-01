# tail.sh: the courier (and the small one's washing clothes) after their last fix
cd /home/claude/w
while ! grep -q ALL_OK /tmp/full.log;do sleep 3;done
s(){ o=$1;shift; python3 crewshot.py /tmp/$o "$@" 2>&1 | grep -E "Error"; }
t(){ python3 turn.py $1 tt/$2 $3 10 380 $4 2>&1 | grep -E "Error"; python3 paint_tt.py tt/$2 show/f >/dev/null 2>&1; rm -f tt/$2_*.exr tt/$2_*.json; echo T2 $2; }
t crew/courier_duty.blend courier_duty 16; t crew/courier_formal.blend courier_formal 6; t crew/courier_casual.blend courier_casual 6
s r_duty .8 28 4.7 2.16 1.00 courier_duty:-1.85:0 guard_duty:-.95:0 dovi_duty:0:0 zeku_duty:.95:0 ../c:1.88:0
for f in formal casual;do s r_$f .7 28 4.0 2.12 .98 courier_$f:-1.5:0 guard_$f:-.52:0 dovi_$f:.48:0 zeku_$f:1.5:0;done
s s_small .8 28 3.05 2.30 1.03 small_duty:-1.0:0 small_formal:0:0 small_casual:1.01:0
for n in s_small r_duty r_formal r_casual;do PK=1.5 python3 paint_crew.py /tmp/$n.exr G_$n.jpg sheet 1.02 >/dev/null;done
echo TAIL_OK
