"""Prepare CSS framing for reviewed menu cutouts and portrait dessert photos.
Requires Pillow/numpy/OpenCV. Does not alter source bitmap assets.
The item ranges are reviewed classifications of the current imported snapshot;
review contact sheets again before applying to a replacement menu.
"""
import json
from pathlib import Path
import numpy as np
import cv2
from PIL import Image
root=Path('customer-view'); data=json.loads((root/'src/data/menu.json').read_text(encoding='utf-8')); profiles={}
for outlet,items in data.items():
 for item in items:
  number=int(item['id'].rsplit('-',1)[1]); is_drink=(outlet=='nifayyi-warung' and 71<=number<=126) or (outlet=='theater-source' and 113<=number<=174)
  im=Image.open(root/'assets/nifayyi'/item['image'].lstrip('/')).convert('RGB'); w,h=im.size
  if is_drink:
   a=np.array(im.resize((256,256))); rgb=a.astype(np.int16); mask=((rgb.min(2)<215)&((rgb.max(2)-rgb.min(2)>20)|(rgb.mean(2)<170))).astype(np.uint8)
   count,labels,stats,centroids=cv2.connectedComponentsWithStats(mask)
   if count<2: continue
   areas=stats[1:,cv2.CC_STAT_AREA]; keep=[i+1 for i,area in enumerate(areas) if area>max(8,areas.max()*.003)]
   x0=min(stats[i,0] for i in keep); y0=min(stats[i,1] for i in keep); x1=max(stats[i,0]+stats[i,2] for i in keep); y1=max(stats[i,1]+stats[i,3] for i in keep)
   span=max(x1-x0,y1-y0)/256; scale=min(1.65,max(1,.78/span))
   # Keep the detected subject wholly inside the visible square, plus a small margin.
   cx=(x0+x1)/512; cy=(y0+y1)/512
   profiles[item['image']]={'scale':round(scale,3),'x':round(scale*(.5-cx)*100,2),'y':round(scale*(.5-cy)*100,2),'fit':'contain','position':'50% 50%'}
  elif h/w>1.15:
   profiles[item['image']]={'scale':.94,'x':0,'y':0,'fit':'contain','position':'50% 50%'}
# Manually reviewed rice frames: exclude plate-rim corners, retain the full mound.
profiles['/menu/nifayyi-warung/31.jpg']={'scale':1.414,'x':0,'y':-10.15,'fit':'contain','position':'50% 50%'}
profiles['/menu/theater-source/80.jpg']={'scale':1.11,'x':0,'y':-0.56,'fit':'contain','position':'50% 50%'}
profiles['/menu/theater-source/70.jpg']={'scale':.9,'x':0,'y':0,'fit':'contain','position':'50% 50%'}
(root/'src/data/photo-framing.json').write_text(json.dumps(profiles,indent=2),encoding='utf-8')
print('Framing profiles:',len(profiles))
