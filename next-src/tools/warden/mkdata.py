import json,glob,numpy as np,os
from PIL import Image
D=16;O=6;std=lambda a,b,c:[['duty','Duty',D,a],['formal','Formal',O,b],['casual','Casual',O,c]]
X=lambda i,*t:[[f'x_{i}_{k}.jpg',s] for k,s in zip('abc',t)]
P=[
dict(id='warden',name='The Warden',short='Warden',role='Governs the island for the Watch',vt='rilu ota',head='The strongest man in the yard, and a father first',say="It's getting cold.",
 is_="He fought in the war, lost a leg, and found out on the last day who he had been fighting. He has kept the peace, and the secret, ever since.",
 facts=[['Wants','Everyone safe.'],['Hides','That the Runner passed the exam, and why he told him otherwise.'],['On him','Nine keys, Skree\'s feathers, a sleeve the Runner mended as a boy.']],
 fits=[['duty','Coat',D,'Closed coat, black thread on black wool. The iron foot is the only sign of the leg.'],['war','War',O,'He forged it himself. Nine locks, and the long rifle folded into the iron leg.'],['quiet','Secret work',O,'The mask says en dasu, not found. It broke once and he put it back together.']],
 faces=[['wf_a.jpg','The face'],['wf_b.jpg','The helmet'],['wf_c.jpg','The mask']],fnote='His beard and hair are separate strands, so expressions need the light model first.',
 skills=[['Black Step','Sinks into his shadow and rises out of yours.','Watch your own shadow. It moves first.'],['Long Shot','The leg unfolds into the rifle and fires straight through cover.','A crimson seal marks the spot.'],['Iron Kneel','He stamps, and black plates come up.','You can run on them.'],['Borrowed Iron','Every dropped gun lifts and fires for him.','Pick them up first.'],['Standing Shadow','His shadow gets up and fights from the other side.','Light thins it.'],['The Ninth Lock','The helmet closes. All of it at once, and it is killing him.','A clean hit knocks a lock shut.']]),
dict(id='halla',name='Halla',short='Halla',role="The Warden's guard, on his left",vt='halla',head='She would die for him, and she eats all day',say="I didn't ask.",
 is_='Under the last warden she was chained on the wall for a winter. This one came out on his first day with a key, and stood her watch himself.',
 facts=[['Wants','Never to see him ashamed.'],['Hides','Nothing. She can\'t lie. When she has to, she looks at the floor.'],['On her','A spear, a soup tin, one of Skree\'s feathers.']],
 fits=std('Heavy iron on her shield side, light on the spear side.','A long coat, a half cape, and a pennant on the spear.','A crossed coat with a family word in the hem, a red sash, and a cup that keeps itself warm.'),
 faces=X('halla','At her post','Soup','Lying'),
 skills=[['Nothing Past Me','Takes a blow meant for somebody else. She can teach it to the Runner.','She steps in front before it lands.'],['Come Back','Throws the spear and it returns along the same line.','It hurts both ways.'],['Winter','Plants the spear and the ground goes cold. Everyone on it is slow, her too.','Frost runs out from the spear.']]),
dict(id='miro',name='Miro',short='Miro',role="The Warden's guard, on his right",vt='miro',head='He writes everything down, and it has stopped adding up',say="Asleep. I've written it down.",
 is_="He came to the Watch at eleven and couldn't read. The Warden taught him, every night for a year. Now he reads everything.",
 facts=[['Wants','To be wrong about this.'],['Hides','A second book.'],['On him','A long rifle, the book on a chain, glasses, one of Skree\'s feathers.']],
 fits=std('Rifle on his back, book on his hip, light plate so he can lie flat.','Half cape on the other side from Halla\'s. Together they frame the Warden.','A slate-blue tunic, a grey sash, and a small light clipped to the page.'),
 faces=X('miro','At his post','Something is off','Tired'),
 skills=[['Noted','Use the same move twice and the third time he shoots first.','You hear the pencil.'],['Strike Out','Crosses out one of your spells for eight seconds.','You see the line go through it.'],['Hanging Shot','A bullet waits in the air and goes when somebody crosses it.','It glints.']]),
dict(id='tall',name='The tall one',short='Tall one',role='The En Dasu. Hidden guard, on no list',vt='en',head='He has been in every room you thought was empty',say='',
 is_='One of two guards nobody knows about. His mask carries half of a message: en, which means not.',
 facts=[['Always','Within a few steps of the Warden, in the shadow.'],['Never','Seen without the mask or the hat.'],['On him','One long blade.']],
 fits=std('A long torn cloak, wrapped arms, matt plates that catch no light.','He stands along the wall at state dinners. Nobody counts the statues.','He sweeps the square. The broom is as long as the blade.'),
 faces=[['mf_tall_a.jpg','On duty'],['mf_tall_b.jpg','State dinner'],['mf_tall_c.jpg','Off duty']],fnote='He has one expression. That is the point of him.',
 skills=[['Not Here',"Can't be seen while he stands still.",'Lanterns and rain give him away.'],['The Late Cut','No sound. The cut lands a beat after the blade has passed.','Count one, then move.'],['Not Found','While both masks look at you, the map, markers and lock-on go.','Break the line to one of them.']]),
dict(id='small',name='The small one',short='Small one',role='The En Dasu. Hidden guard, on no list',vt='dasu',head='If she has touched you, he already knows where you are',say='',
 is_='The other half. Her mask says dasu, found. You have to see both masks to read the message, and nobody has.',
 facts=[['Always','Above you, not behind you.'],['Never','In the same street as him by day.'],['On her','Two short blades, and hooks on her gloves for walls.']],
 fits=std('Short cape, tight wraps, nothing to catch on a wall.','The same robe as his, cut smaller.','She does the washing. The mask is under it. Same hat as his, same red cord.'),
 faces=[['mf_small_a.jpg','On duty'],['mf_small_b.jpg','State dinner'],['mf_small_c.jpg','Off duty']],fnote='The red cord on both hats is there for players who look.',
 skills=[['Found','If she touches you, her partner can step to where you are, once.','Your outline turns red.'],['Not Found','While both masks look at you, the map, markers and lock-on go.','Break the line to one of them.']]),
dict(id='zeku',name='Captain Zeku',short='Zeku',role='Captain of the Watch. Three locks',vt='zeku',head='An old family, and very clean boots',say='I was standing near it.',
 is_='The bad apple. He takes money to look away. He also tells the Runner the truth, and isn\'t believed.',
 facts=[['Wants','To be owed.'],['Hides','That he is frightened of the Warden.'],['On him','Polished plate, white gloves, a sabre nobody has seen him draw.']],
 fits=std('Three locks on a mirror-bright chest. It has never been hit.','Full cape, both shoulders, two sashes. He would wear a third.','A silk robe before noon, and somebody else\'s wine.'),
 faces=X('zeku','On parade','Charming','Afraid'),
 skills=[['Owed','Heals by taking it from his own men.','They notice. Leave him standing and they may stop helping.']]),
dict(id='dovi',name='Dovi',short='Dovi',role='Sergeant of the Watch. One lock',vt='dovi',head='The jacket is new and he has to deserve it',say='Somebody up there likes me.',
 is_="The Runner's foster brother. He has just made sergeant, and he knows the score of an exam the Runner was told he failed.",
 facts=[['Wants','To deserve the jacket.'],['Hides','The exam score.'],['On him','An automatic, four pouches, one lock he polishes.']],
 fits=std('One lock, one light plate, room to run.','First cape he has owned. He keeps checking it\'s still there.','Home for dinner, in the coat Sahe mended. The stitches are red.'),
 faces=X('dovi','Sergeant','Brother','Counting to a hundred'),
 skills=[['Call It','Gives his squad one order at a time, out loud.','Down him and they hesitate.'],['The Verdict','Three straight bars of light, half a second apart. Already in the game.','The ring closes, then it comes.'],['The March','Three hard steps and a blow. Already in the game.','His line lights up on the ground.']]),
dict(id='guard',name='Watchman',short='Watchman',role='The Watch. No lock',vt='ota',head='The one you will meet most often',say='',
 is_='Taken in as a child, trained, fed, and told there is nothing under the island but the dark. Good at the job.',
 facts=[['Wants','To get through the shift.'],['Alone','Careful.'],['In a line','Hard to move.']],
 fits=std('Helmet over the eyes, plain plate, black thread on the hem only.','The plainest coat in the hall.','A tradesman\'s clothes: green vest, clay sash, two spell cells, one of them dead.'),
 faces=X('guard','On parade','Hour six','Something moved'),
 skills=[['Shield Line','Shoulder to shoulder they share one guard.','Split them up.'],['The Verdict','Three straight bars of light. Already in the game.','The ring closes, then it comes.'],['The March','Three hard steps and a blow. Already in the game.','His line lights up on the ground.']]),
dict(id='courier',name='Courier',short='Courier',role='Lowest rank there is. No badge',vt='kelu',head='She runs so that others can fight',say='',
 is_='Not the Runner. One of the others in the same uniform, with the same gap where a badge would go, sewn shut in red.',
 facts=[['Wants','To finish the round before dark.'],['Carries','A satchel, and more news than she should.'],['Never','Fights.']],
 fits=std('Rolled sleeves, red wraps, everything tied down.','A borrowed jacket and a red armband.','A blue tunic, a sand-coloured sash, and a slate on her arm for writing small spells.'),
 faces=X('courier','On the round','Beat the bell','The whistle'),
 skills=[['The Whistle','Runs for help the moment she sees you.','Catch her, or let her go. She remembers.']])]
from sklearn.cluster import KMeans
def cols(i):
    px=[]
    for n in(0,8):
        a=np.array(Image.open(f'show/f/{i}_duty_{n:02d}.webp').convert('RGBA')).reshape(-1,4);px.append(a[a[:,3]>250][:,:3])
    X_=np.concatenate(px)[::7].astype(float);km=KMeans(7,n_init=4,random_state=1).fit(X_);c=km.cluster_centers_;w=np.bincount(km.labels_)/len(X_);o=np.argsort(c.sum(1));return [['#%02x%02x%02x'%tuple(c[j].round().astype(int)),round(float(max(w[j],.03)),3)] for j in o]
def height(i):
    b='duty' if i=='warden' or not os.path.exists(f'show/f/{i}_formal_00.webp') else 'formal';a=np.array(Image.open(f'show/f/{i}_{b}_00.webp'))[...,3]>128;W=a.shape[1];r=np.where(a[:,W//2-22:W//2+22].any(1))[0];return (977-r[0])/380
for p in P:
    p['is']=p.pop('is_');p['cols']=cols(p['id']);h=height(p['id']);p['h']='%.2f m'%h
    p['cnote']={'warden':'Black wool, crimson lining, bone and black feather. The feathers are the brightest thing, so your eye goes to his shoulder and face.','zeku':'The only one in polished metal. In a crowd of matt black he is the first you see, which is how he likes it.','courier':'The most red of anyone in the Watch, because she is meant to be spotted and let through.'}.get(p['id'],'Almost all quiet black. One warm face or one pale mask is the brightest point, so you always know where to look.')
    print(p['id'],p['h'],p['cols'][-1])
CMP=[['The Warden, as painted',701632,0],['Halla, as painted',349970,0],['Everything the phone may draw at once',320000,1],['A main character in the game',12000,1],['A watchman in the game',4000,1]]
TODO=[['Shape, model sheet, turnaround','Done','Every outfit from all sides, on this page.'],['Outfits by station','Done','Duty, formal and casual, cut to rank. The Warden\'s full dress is still to come.'],['Faces','Done','Three each for the six with faces. The same face rig can do speech later.'],['Skills and how you see them coming','Done','Written, not built. Each has a sign the player can learn.'],['Light copies','Next','Rebuild each at 12,000 triangles, 4,000 for watchmen and couriers, as one mesh with one to three materials.'],['Painted skins','Next','Bake this look into one small picture per character, so the phone does less work.'],['Skeleton','Next','All of them share one body skeleton already, so one set of moves can fit everyone.'],['Moves','Next','Stand, walk, run, hit, fall, and one signature move each. Cloaks and coats by the game\'s own cloth.'],['Test on the Motorola','Last','Two guards, the Warden and a street in view, at full speed.']]
open('show/data.js','w').write('const P='+json.dumps(P,ensure_ascii=False)+',\nCMP='+json.dumps(CMP)+',\nTODO='+json.dumps(TODO)+';\n')
