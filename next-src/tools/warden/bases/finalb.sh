cd /home/claude/w
python3 base_low.py /tmp/B_low .8 24 2>&1 | grep -E "RENDER|Error"
for n in hall keep signal post ember stop;do python3 base_sets.py $n /tmp/B_$n .8 20 2>&1 | grep -E "RENDER|Error";done
Q=B_ bash pall.sh; echo DONE
