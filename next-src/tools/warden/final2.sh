cd /home/claude/w; CALM="$(cat face.txt)"
b(){ FACE="$2" python3 crew.py voice $1 2>&1 | grep -E "Error|BUILT|line [0-9]" | cut -c1-140; }
s(){ o=$1;shift; python3 crewshot.py /tmp/$o "$@" 2>&1 | grep -E "Error|REND|line [0-9]"; }
p(){ PK=$3 python3 paint_crew.py /tmp/$1.exr G_$1.jpg sheet $2; rm -f /tmp/$1.exr; }
b lining "$CALM"; s vln 2.2 16 .50 .60 1.20 voice_lining:0:0; p vln 1.15 1.0
b duty "$CALM"
s vt .8 22 3.45 2.56 1.20 voice_duty:-1.02:0 voice_duty:.16:-90 voice_duty:1.12:180; p vt 1.02 1.4
s vf 2.3 24 .62 .60 1.66 voice_duty:0:-24; p vf 1.10 1.0
s vch 2.1 20 .56 .66 1.25 voice_duty:0:0; p vch 1.05 1.1
s vhm 1.6 20 .95 .80 .58 voice_duty:0:-62; p vhm 1.05 1.2
s vbk 1.6 20 .95 1.10 .76 voice_duty:0:180; p vbk 1.05 1.2
s vp .8 22 2.7 2.56 1.20 ../c:-.62:0 voice_duty:.78:0; p vp 1.02 1.4
b formal "$CALM"; b war "AK_01_BrowDownLeft:0.0"; b casual "$CALM"
s vfo .8 22 1.25 2.56 1.20 voice_formal:.05:0; p vfo 1.02 1.4
s vwa .8 22 1.25 2.56 1.20 voice_war:.05:0; p vwa 1.06 1.4
s vwf 2.3 20 .46 .46 1.67 voice_war:0:-18; p vwf 1.25 1.0
s vk .8 22 1.05 2.02 .96 voice_casual:0:-16; p vk 1.05 1.4
AN=m_idle_touch_face_02 FR=.42 b edge "AU_01_InnerBrowRaiser:1.0,AK_21_EyeWideLeft:.7,AK_22_EyeWideRight:.7"
s ve .8 22 1.80 2.34 1.11 voice_edge:0:0; p ve 1.02 1.4
export NOSTAFF=1
f(){ b duty "$2"; s $1 2.6 18 .40 .44 1.665 voice_duty:0:$3; p $1 1.12 1.0; }
f vx1 "AK_25_JawOpen:1.15,AK_44_MouthSmileLeft:1.5,AK_45_MouthSmileRight:1.5,AK_07_CheekSquintLeft:1.5,AK_08_CheekSquintRight:1.5,AK_19_EyeSquintLeft:1.5,AK_20_EyeSquintRight:1.5,AU_41_LidDroop:1.2,AU_01_InnerBrowRaiser:.9" -10
f vx2 "AU_41_LidDroop:.9,AU_01_InnerBrowRaiser:.5,AK_44_MouthSmileLeft:.35,AK_45_MouthSmileRight:.35" 14
f vx3 "AK_44_MouthSmileLeft:1.1,AK_45_MouthSmileRight:1.1,AK_21_EyeWideLeft:.35,AK_22_EyeWideRight:.35,AK_05_BrowOuterUpRight:.9,AK_04_BrowOuterUpLeft:.9" 0
f vx4 "AU_01_InnerBrowRaiser:1.4,AU_04_BrowLowerer:.6,AK_21_EyeWideLeft:1,AK_22_EyeWideRight:1,AK_25_JawOpen:.25,AK_30_MouthFrownLeft:.8,AK_31_MouthFrownRight:.8" -22
unset NOSTAFF; b duty "$CALM"; echo FINAL2OK
