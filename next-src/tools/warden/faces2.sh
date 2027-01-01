cd /home/claude/w
fc(){ FACE="$4" OUT="_$3" python3 crew.py $1 $2 2>&1 | grep -E "Error"; python3 crewshot.py /tmp/x_$1_$3 1.25 20 .46 .50 $5 $1_$2_$3:0:0 2>&1 | grep -E "RENDER|Error"; PK=1.0 python3 paint_crew.py /tmp/x_$1_$3.exr show/x_$1_$3.jpg sheet 1.1 >/dev/null; rm -f crew/$1_$2_$3.blend; }
fc halla duty b "AU_12_LipCornerPuller:1.2,AK_44_MouthSmileLeft:.7,AK_45_MouthSmileRight:.7,AU_06_CheekRaiser:1,AU_01_InnerBrowRaiser:.5" 1.66
fc dovi duty b "AU_12_LipCornerPuller:1.3,AK_44_MouthSmileLeft:.8,AK_45_MouthSmileRight:.8,AU_06_CheekRaiser:1.1,AK_25_JawOpen:.22,AU_25_LipsPart:.6" 1.67
fc dovi duty c "AU_01_InnerBrowRaiser:1.4,AK_36_MouthPressLeft:1.3,AK_37_MouthPressRight:1.3,AU_43_L_EyeClosed:1,AU_43_R_EyeClosed:1,AU_17_ChinRaiser:.8" 1.67
fc courier duty b "AU_12_LipCornerPuller:1.3,AK_44_MouthSmileLeft:.9,AK_45_MouthSmileRight:.6,AU_06_CheekRaiser:1,AK_25_JawOpen:.18,AU_25_LipsPart:.6,AK_05_BrowOuterUpRight:1" 1.60
fc courier duty c "AK_38_MouthPucker:1.5,AU_18_LipPuckerer:1,AU_22_LipFunneler:.8,AK_21_EyeWideLeft:1.1,AK_22_EyeWideRight:1.1,AU_01_InnerBrowRaiser:1.2,AK_06_CheekPuff:.7" 1.60
fc zeku duty b "AU_12_R_LipCornerPuller:1.4,AK_45_MouthSmileRight:.9,AK_05_BrowOuterUpRight:1.3,AK_19_EyeSquintLeft:.6,AK_20_EyeSquintRight:.5" 1.67
echo F2DONE
