"""Arrange unchanged Eevee frames beside the approved target crops (Pillow)."""
from pathlib import Path
import argparse
import json
from PIL import Image, ImageOps, ImageDraw
ROOT=Path(__file__).resolve().parents[3]
BASE=ROOT/'design-explorations/life-episode/art-2/characters'
R=BASE/'renders'
CAST=['player','rita','davide','chiara','bruno','giulia']
parser=argparse.ArgumentParser()
parser.add_argument('--revision',type=int,default=6)
revision=parser.parse_args().revision

def paste(canvas,path,box):
    im=Image.open(path).convert('RGB');im=ImageOps.contain(im,(box[2]-box[0],box[3]-box[1]))
    canvas.paste(im,(box[0]+(box[2]-box[0]-im.width)//2,box[1]))

sheet=Image.open(BASE/'cast-design.png')
turn=Image.new('RGB',(1536,1700),'#faf3e9');d=ImageDraw.Draw(turn)
for i,cid in enumerate(CAST):
    y=32+i*276
    # Isolate the three figures, so target and rendered people have comparable size.
    top=[0,218,399,559,709,857][i];bottom=[218,399,559,709,857,1024][i]
    for col,(left,right) in enumerate([(420,590),(760,940),(1110,1300)]):
        crop=sheet.crop((left,top,right,bottom))
        crop=ImageOps.contain(crop,(235,250))
        turn.paste(crop,(col*244+(235-crop.width)//2,y+24))
    d.text((10,y),f'APPROVED TARGET / {cid} / front - back - three-quarter',fill='#34291f')
    for j,view in enumerate(['front','back','three-quarter']):paste(turn,R/f'round-{revision}-{cid}-{view}.png',(738+j*264,y+20,1002+j*264,y+274))
    d.text((750,y),f'EEVEE / FINAL ROUND {revision} / front - back - three-quarter',fill='#34291f')
turn.save(R/'cast-target-comparison.png')
for round_id in range(1,revision+1):
    if not (R/f'round-{round_id}-walk-8.png').exists():continue
    contact=Image.new('RGB',(1024,660),'#faf3e9');draw=ImageDraw.Draw(contact)
    for i in range(8):
        x=i%4*256;y=i//4*320
        paste(contact,R/f'round-{round_id}-walk-{i+1}.png',(x,y+20,x+256,y+320));draw.text((x+10,y+4),f'{i+1:02} / phase {i/8:.3f}',fill='#34291f')
    contact.save(R/f'round-{round_id}-walk-contact-sheet.png')
walk=Image.new('RGB',(1536,1280),'#faf3e9');paste(walk,BASE/'animation-walk-idle.png',(0,0,1536,620));paste(walk,R/f'round-{revision}-walk-contact-sheet.png',(0,620,1536,1280));walk.save(R/'walk-target-comparison.png')
# True transparent 96px silhouettes on both review grounds.
small=Image.new('RGB',(900,310),'#faf3e9');d=ImageDraw.Draw(small)
d.rectangle((0,155,900,310),fill='#1c2630')
for i,cid in enumerate(CAST):
    im=Image.open(R/f'round-{revision}-{cid}-96px.png').convert('RGBA')
    for row in range(2):
        y=12+row*155;small.paste(im,(i*150+27,y),im)
        d.text((i*150+28,y+108),cid,fill='#fff' if row else '#34291f')
small.save(R/'silhouette-review.png')

social=Image.new('RGB',(1536,1520),'#faf3e9');paste(social,BASE/'animation-talk-wave-wrist.png',(0,0,1536,720))
for row,name in enumerate(['talk','wave','wrist_check']):
    for i in range(5):paste(social,R/f'round-{revision}-{name}-{i+1}.png',(i*307,720+row*260,(i+1)*307,980+row*260))
social.save(R/'social-target-comparison.png')

extended=['nino','leo','ada','elena','headphones','businesswoman']
extra=Image.new('RGB',(1024,1500),'#faf3e9');d=ImageDraw.Draw(extra)
for row,cid in enumerate(extended):
    d.text((12,row*250+8),cid,fill='#34291f')
    for col,view in enumerate(['front','back','three-quarter']):
        paste(extra,R/f'round-{revision}-{cid}-{view}.png',(80+col*310,row*250,390+col*310,(row+1)*250))
extra.save(R/'extended-cast-turnarounds.png')

# The review page and budget bars use the fresh exported-asset report.
metrics=json.loads((R/'asset-verification.json').read_text())
core=[c for c in metrics if c['id'] in CAST]
rows=''.join(f"<tr><td>{c['id']}</td><td><span class='bar' style='width:{c['bytes']/2500:.2f}%'></span><span class='value'>{c['bytes']:,} B</span></td><td>{c['triangles']:,}</td><td>{c['mainPassCalls']}</td></tr>" for c in core)
details=''.join(f"<details><summary>{label}</summary><img src='{R/name}' alt='{label}'></details>" for label,name in [
    ('Walk target and final cycle','walk-target-comparison.png'),
    ('Social and wrist target with rendered poses','social-target-comparison.png'),
    ('96 px silhouettes on light and dark','silhouette-review.png'),
    ('Preserved coordinator cast extensions','extended-cast-turnarounds.png'),
    ('Browser lab: complete current cast','lab-cast-light.png'),
    ('Browser lab: wrist projection on dark','lab-wrist-dark.png'),
])
page=f'''<!doctype html><meta charset="utf-8"><title>Life character review</title>
<style>body{{font:14px/1.5 var(--font-sans);color:var(--foreground,#292a2d);margin:0}}img{{display:block;width:100%;height:auto}}figure{{margin:0 0 16px}}figcaption,p{{font-size:13px;color:var(--muted-foreground,#5e626a)}}table{{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}}th,td{{text-align:left;padding:7px;border-bottom:1px solid var(--border)}}td:nth-child(2){{position:relative;width:40%}}.bar{{position:absolute;left:0;top:6px;height:25px;background:var(--chart-1);opacity:.22}}.value{{position:relative}}details{{margin:16px 0}}summary{{cursor:pointer;font-weight:600}}</style>
<figure><img src="{R/'cast-target-comparison.png'}" alt="Approved cast targets left, final Eevee turnarounds right"><figcaption>Approved targets at left; current round {revision} Blender/Eevee renders at right. The meshes remain simpler and more angular than the image targets; visual approval is still needed.</figcaption></figure>
<table><thead><tr><th>Core cast</th><th>GLB bytes / 250,000 B limit</th><th>Triangles</th><th>Color calls</th></tr></thead><tbody>{rows}</tbody></table>
<p>Six requested identities: {sum(c['bytes'] for c in core):,} bytes / 1,500,000 B · {sum(c['triangles'] for c in core):,} triangles · 7 color calls. Projection adds 3 calls / 145 triangles.</p>
<p>The shared workspace also contains six coordinator-added variants. All twelve occupy {sum(c['bytes'] for c in metrics):,} bytes, exceeding the original six-character aggregate budget. Their individual budgets pass; they are preserved and reported separately.</p>
{details}'''
(BASE/'PHASE-B-REVIEW.html').write_text(page)
