cd /home/claude/w
fc(){ FACE="$4" OUT="_$3" python3 crew.py $1 $2 2>&1 | grep -E "Error"; python3 crewshot.py /tmp/x_$1_$3 1.25 20 .46 .50 $5 $1_$2_$3:0:0 2>&1 | grep -E "RENDER|Error"; PK=1.0 python3 paint_crew.py /tmp/x_$1_$3.exr show/x_$1_$3.jpg sheet 1.1 >/dev/null; rm -f crew/$1_$2_$3.blend; }
fc courier duty b "AU_12_LipCornerPuller:.75,AU_06_CheekRaiser:.9,AK_05_BrowOuterUpRight:1,AK_01_BrowDownLeft:.3" 1.60
fc courier duty c "AK_38_MouthPucker:1.1,AK_21_EyeWideLeft:.8,AK_22_EyeWideRight:.8,AU_01_InnerBrowRaiser:1.0" 1.60
