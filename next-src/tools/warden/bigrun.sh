cd /home/claude/w
t(){ python3 turn.py $1 tt/$2 $3 10 380 $4 2>&1 | grep -E "TURN|Error"; python3 paint_tt.py tt/$2 show/f >/dev/null 2>&1; rm -f tt/$2_*.exr tt/$2_*.json; }
for w in halla miro tall small zeku dovi guard courier;do t crew/${w}_duty.blend ${w}_duty 16;done
t c.blend warden_duty 16
for w in halla miro tall small zeku dovi guard courier;do t crew/${w}_formal.blend ${w}_formal 6; t crew/${w}_casual.blend ${w}_casual 6;done
t w.blend warden_war 6 RIFLE_; t q_old.blend warden_quiet 6
echo TURNSDONE
fc(){ FACE="$4" OUT="_$3" python3 crew.py $1 $2 2>&1 | grep -E "Error"; python3 crewshot.py /tmp/x_$1_$3 1.25 20 .46 .50 $5 $1_$2_$3:0:0 2>&1 | grep -E "RENDER|Error"; PK=1.0 python3 paint_crew.py /tmp/x_$1_$3.exr show/x_$1_$3.jpg sheet 1.1 >/dev/null; rm -f crew/$1_$2_$3.blend; }
fc halla duty a "AK_01_BrowDownLeft:0.0" 1.66
fc halla duty b "AK_44_MouthSmileLeft:.75,AK_45_MouthSmileRight:.75,AK_07_CheekSquintLeft:.6,AK_08_CheekSquintRight:.6,AU_01_InnerBrowRaiser:.3" 1.66
fc halla duty c "AU_64_EyesDown:1,AU_41_LidDroop:.6,AK_36_MouthPressLeft:.8,AK_37_MouthPressRight:.8,AU_01_InnerBrowRaiser:.9" 1.66
fc miro duty a "AK_01_BrowDownLeft:0.0" 1.66
fc miro duty b "AU_04_BrowLowerer:.8,AK_19_EyeSquintLeft:.7,AK_20_EyeSquintRight:.7,AK_39_MouthRight:.4" 1.66
fc miro duty c "AU_41_LidDroop:.9,AU_01_InnerBrowRaiser:.6,AK_30_MouthFrownLeft:.5,AK_31_MouthFrownRight:.5" 1.66
fc zeku duty a "AK_01_BrowDownLeft:0.0" 1.67
fc zeku duty b "AK_45_MouthSmileRight:.9,AK_44_MouthSmileLeft:.2,AK_05_BrowOuterUpRight:.8,AK_19_EyeSquintLeft:.4,AK_20_EyeSquintRight:.4" 1.67
fc zeku duty c "AK_21_EyeWideLeft:1,AK_22_EyeWideRight:1,AU_01_InnerBrowRaiser:1.1,AK_46_MouthStretchLeft:.6,AK_47_MouthStretchRight:.6,AK_25_JawOpen:.12" 1.67
fc dovi duty a "AK_01_BrowDownLeft:0.0" 1.67
fc dovi duty b "AK_44_MouthSmileLeft:.9,AK_45_MouthSmileRight:.9,AK_07_CheekSquintLeft:.7,AK_08_CheekSquintRight:.7,AK_25_JawOpen:.10" 1.67
fc dovi duty c "AU_01_InnerBrowRaiser:1,AU_04_BrowLowerer:.5,AK_36_MouthPressLeft:1,AK_37_MouthPressRight:1,AK_21_EyeWideLeft:.6,AK_22_EyeWideRight:.6" 1.67
fc guard formal a "AK_01_BrowDownLeft:0.0" 1.67
fc guard formal b "AU_41_LidDroop:.8,AK_39_MouthRight:.6,AK_30_MouthFrownLeft:.4" 1.67
fc guard formal c "AU_04_BrowLowerer:1,AK_21_EyeWideLeft:.8,AK_22_EyeWideRight:.8,AK_25_JawOpen:.35" 1.67
fc courier duty a "AK_01_BrowDownLeft:0.0" 1.60
fc courier duty b "AK_44_MouthSmileLeft:1,AK_45_MouthSmileRight:.7,AK_07_CheekSquintLeft:.7,AK_08_CheekSquintRight:.7,AK_05_BrowOuterUpRight:.6" 1.60
fc courier duty c "AK_38_MouthPucker:1,AK_32_MouthFunnel:.3,AK_21_EyeWideLeft:.6,AK_22_EyeWideRight:.6,AU_01_InnerBrowRaiser:.6" 1.60
echo FACESDONE
