"""Pack the two generated 6x6 sheets; no redrawing or Blender dependency.
Run: uv run --with pillow python art/life/cutouts/pack_atlas.py
"""
from pathlib import Path
from PIL import Image, ImageDraw
import json
ROOT=Path(__file__).resolve().parents[3]
DEST=ROOT/'public/life/characters'
PROOF=ROOT/'design-explorations/life-episode/art-2/characters/cutouts'
ROWS=[['player','rita','davide','chiara','bruno','giulia'],['nino','leo','ada','elena','headphones','businesswoman']]
CW,CH=128,192
sheet=Image.new('RGBA',(CW*12,CH*6),(0,0,0,0));manifest={'width':CW*12,'height':CH*6,'cellWidth':CW,'cellHeight':CH,'characters':{}}
for source_index,ids in enumerate(ROWS):
    source=Image.open(Path(__file__).parent/f'sheet-{chr(97+source_index)}.png').convert('RGBA')
    for row,cid in enumerate(ids):
        cells=[];bounds=[]
        for frame in range(6):
            cell=source.crop((round(frame*source.width/6),round(row*source.height/6),round((frame+1)*source.width/6),round((row+1)*source.height/6)))
            # Ignore nearly transparent pixels when measuring the authored silhouette.
            alpha=cell.getchannel('A');bbox=alpha.point(lambda a:255 if a>96 else 0).getbbox()
            assert bbox, (cid,frame)
            bounds.append(bbox);cells.append(cell)
        # Keep one scale per identity so a walking silhouette never grows/shrinks.
        max_width=max(b[2]-b[0] for b in bounds);max_height=max(b[3]-b[1] for b in bounds)
        fit=min((CW-16)/max_width,(CH-12)/max_height)
        index=source_index*6+row;frames=[]
        for frame,(cell,bbox) in enumerate(zip(cells,bounds)):
            figure=cell.crop(bbox)
            figure=figure.resize((round(figure.width*fit),round(figure.height*fit)),Image.Resampling.LANCZOS)
            x=(index%2*6+frame)*CW;y=(index//2)*CH
            sheet.alpha_composite(figure,(x+(CW-figure.width)//2,y+CH-6-figure.height))
            frames.append({'x':x,'y':y})
        manifest['characters'][cid]={'frames':frames}
DEST.mkdir(parents=True,exist_ok=True);PROOF.mkdir(parents=True,exist_ok=True)
sheet.save(DEST/'cutout-atlas.webp','WEBP',quality=85,method=6,exact=True)
assert (DEST/'cutout-atlas.webp').stat().st_size<=1500000
(ROOT/'src/domains/life-episode/ui/scene/characters/cutout-atlas.json').write_text(json.dumps(manifest,indent=2)+'\n')
# Contact proof uses the actual packed texture and preserves transparent source art.
proof=Image.new('RGBA',sheet.size,'#eee3ca');proof.alpha_composite(sheet);proof.convert('RGB').save(PROOF/'atlas-contact.png')
summary={'characters':len(manifest['characters']),'frames':72,'bytes':(DEST/'cutout-atlas.webp').stat().st_size,'width':sheet.width,'height':sheet.height,'format':'WebP RGBA','mainPassDrawCalls':2,'trianglesPerCharacter':4}
(PROOF/'atlas-metrics.json').write_text(json.dumps(summary,indent=2)+'\n');print(json.dumps(summary))
