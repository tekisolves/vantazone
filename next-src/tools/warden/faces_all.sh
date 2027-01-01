# every face, final settings
cd /home/claude/w
fc(){ FACE="$4" OUT="_$3" python3 crew.py $1 $2 2>&1 | grep -E "Error"; python3 crewshot.py /tmp/x_$1_$3 1.25 20 .46 .50 $5 $1_$2_$3:0:0 2>&1 | grep -E "RENDER|Error"; PK=1.0 python3 paint_crew.py /tmp/x_$1_$3.exr show/x_$1_$3.jpg sheet 1.1 >/dev/null; rm -f crew/$1_$2_$3.blend; }
fc halla duty a "AK_01_BrowDownLeft:0.0" 1.66
fc halla duty b "AU_12_LipCornerPuller:1.2,AK_44_MouthSmileLeft:.7,AK_45_MouthSmileRight:.7,AU_06_CheekRaiser:1,AU_01_InnerBrowRaiser:.5" 1.66
fc halla duty c "AU_64_EyesDown:1,AU_41_LidDroop:.6,AK_36_MouthPressLeft:.8,AK_37_MouthPressRight:.8,AU_01_InnerBrowRaiser:.9" 1.66
fc miro duty a "AK_01_BrowDownLeft:0.0" 1.66
fc miro duty b "AU_04_BrowLowerer:.8,AK_19_EyeSquintLeft:.7,AK_20_EyeSquintRight:.7,AK_39_MouthRight:.4" 1.66
fc miro duty c "AU_41_LidDroop:.9,AU_01_InnerBrowRaiser:.6,AK_30_MouthFrownLeft:.5,AK_31_MouthFrownRight:.5" 1.66
fc zeku duty a "AK_01_BrowDownLeft:0.0" 1.67
fc zeku duty b "AU_12_R_LipCornerPuller:1.4,AK_45_MouthSmileRight:.9,AK_05_BrowOuterUpRight:1.3,AK_19_EyeSquintLeft:.6,AK_20_EyeSquintRight:.5" 1.67
fc zeku duty c "AK_21_EyeWideLeft:1,AK_22_EyeWideRight:1,AU_01_InnerBrowRaiser:1.1,AK_46_MouthStretchLeft:.6,AK_47_MouthStretchRight:.6,AK_25_JawOpen:.12" 1.67
fc dovi duty a "AK_01_BrowDownLeft:0.0" 1.67
fc dovi duty b "AU_12_LipCornerPuller:1.3,AK_44_MouthSmileLeft:.8,AK_45_MouthSmileRight:.8,AU_06_CheekRaiser:1.1,AK_25_JawOpen:.22,AU_25_LipsPart:.6" 1.67
fc dovi duty c "AU_01_InnerBrowRaiser:1.4,AK_36_MouthPressLeft:1.3,AK_37_MouthPressRight:1.3,AU_43_L_EyeClosed:1,AU_43_R_EyeClosed:1,AU_17_ChinRaiser:.8" 1.67
fc guard formal a "AK_01_BrowDownLeft:0.0" 1.67
fc guard formal b "AU_41_LidDroop:.8,AK_39_MouthRight:.6,AK_30_MouthFrownLeft:.4" 1.67
fc guard formal c "AU_04_BrowLowerer:1,AK_21_EyeWideLeft:.8,AK_22_EyeWideRight:.8,AK_25_JawOpen:.35" 1.67
fc courier duty a "AK_01_BrowDownLeft:0.0" 1.60
fc courier duty b "AU_12_LipCornerPuller:.75,AU_06_CheekRaiser:.9,AK_05_BrowOuterUpRight:1,AK_01_BrowDownLeft:.3" 1.60
fc courier duty c "AK_38_MouthPucker:1.1,AK_21_EyeWideLeft:.8,AK_22_EyeWideRight:.8,AU_01_InnerBrowRaiser:1.0" 1.60
s(){ o=$1;shift; python3 crewshot.py /tmp/$o "$@" 2>&1 | grep -E "Error"; }
for q in "tall 1.72" "small 1.55";do set -- $q; n=0;for f in duty formal casual;do l=$(echo abc|cut -c$((n+1)));z=$2; s m_$1_$l 1.25 20 .52 .565 $z $1_$f:0:0; PK=1.0 python3 paint_crew.py /tmp/m_$1_$l.exr show/mf_$1_$l.jpg sheet 1.1 >/dev/null;n=$((n+1));done;done
