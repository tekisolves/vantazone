# VANTA ZONE fixed map: one hand-made quarter (NW, x0-19 y0-19), turned 4 ways around the centre.
import numpy as np,sys
Q=[
"####################",
"#......x.......B....",
"#.BBBB...BBBB..B....",
"#.BBBB...BBBB.......",
"#.BBBB...BBBB..B....",
"#........BBBB..B.x..",
"#..x...........w....",
"#.BBB..BBB..BBBB....",
"#.BBB..BBB..BBBB..BB",
"#.BBB..BBB..BBBB..BB",
"#x.....BBB..........",
"#.ww.........x..Bx..",
"#.BBBB..BBBBB...B...",
"#.BBBB..BBBBB..x....",
"#.BBBB..BBBBB.BB....",
"#...........xBB.....",
"#.BB..BB............",
"#...........x.......",
"#....x..............",
"#.......BB..........",
]
assert all(len(r)==20 for r in Q) and len(Q)==20
def build():
    G=np.full((40,40),'.',dtype='<U1')
    for y in range(20):
        for x in range(20):
            c=Q[y][x];p=(x,y)
            for k in range(4):
                G[p[1],p[0]]=c;p=(39-p[1],p[0])        # rotate 90 deg clockwise about the centre
    return G
if __name__=='__main__':
    G=build();print('\n'.join(''.join(r) for r in G))
