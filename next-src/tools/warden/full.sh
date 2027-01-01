# full.sh: everything that has a body in it, drawn again. sheets first, then faces, then the turnarounds
cd /home/claude/w
s(){ o=$1;shift; python3 crewshot.py /tmp/$o "$@" 2>&1 | grep -E "Error|line [0-9]"; }
s s_halla .8 28 3.05 2.78 1.27 halla_duty:-1.0:0 halla_formal:0:0 halla_casual:1.02:0
for w in miro tall small;do s s_$w .8 28 3.05 2.30 1.03 ${w}_duty:-1.0:0 ${w}_formal:0:0 ${w}_casual:1.01:0;done
s r_duty .8 28 4.7 2.16 1.00 courier_duty:-1.85:0 guard_duty:-.95:0 dovi_duty:0:0 zeku_duty:.95:0 ../c:1.88:0
for f in formal casual;do s r_$f .7 28 4.0 2.12 .98 courier_$f:-1.5:0 guard_$f:-.52:0 dovi_$f:.48:0 zeku_$f:1.5:0;done
for n in s_halla s_miro s_tall s_small r_duty r_formal r_casual;do PK=1.5 python3 paint_crew.py /tmp/$n.exr G_$n.jpg sheet 1.02 >/dev/null;done
s f_halla 2 28 .60 .66 1.63 halla_duty:0:0; s f_miro 2 28 .60 .66 1.63 miro_duty:0:0
for n in f_halla f_miro;do PK=1.0 python3 paint_crew.py /tmp/$n.exr G_$n.jpg sheet 1.1 >/dev/null;done
echo SHEETS_OK
python3 scene_watch.py /tmp/w_group both 1 40 2>&1 | grep -E "Error"; python3 paint_quiet.py /tmp/w_group.exr G_group.jpg 1.7 >/dev/null; echo GROUP_OK
bash faces_all.sh; echo FACES_OK
t(){ python3 turn.py $1 tt/$2 $3 10 380 $4 2>&1 | grep -E "Error"; python3 paint_tt.py tt/$2 show/f >/dev/null 2>&1; rm -f tt/$2_*.exr tt/$2_*.json; echo T $2; }
for w in dovi courier halla miro zeku guard tall small;do t crew/${w}_duty.blend ${w}_duty 16; t crew/${w}_formal.blend ${w}_formal 6; t crew/${w}_casual.blend ${w}_casual 6;done
echo ALL_OK
