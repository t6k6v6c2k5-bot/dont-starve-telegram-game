from PIL import Image, ImageDraw, ImageFont, ImageFilter
F='/home/user/dont-starve-telegram-game/tools/neurokadr/fonts/Montserrat-ExtraBold.ttf'
W,H=1080,1920
im=Image.new('RGBA',(W,H),(0,0,0,0))
g=Image.new('L',(1,620))
for y in range(620): g.putpixel((0,y),int(170*(1-y/620)**1.3))
im.paste(Image.new('RGBA',(W,620),(0,0,0,255)),(0,0),g.resize((W,620)))
d=ImageDraw.Draw(im); f=ImageFont.truetype(F,96)
y=190
for t,c in [("Вебкамера за $10",(255,255,255)),("= глаза для Claude",(255,214,0))]:
    w=d.textlength(t,font=f); d.text(((W-w)/2,y),t,font=f,fill=c,stroke_width=7,stroke_fill=(0,0,0)); y+=125
fs=ImageFont.truetype(F,42); t="Инструкция бесплатно — пиши КЛОД"
tw=d.textlength(t,font=fs); pw,ph=int(tw+64),96
st=Image.new('RGBA',(pw+40,ph+40),(0,0,0,0)); sd=ImageDraw.Draw(st)
sd.rounded_rectangle((20,26,20+pw,26+ph),24,fill=(0,0,0,110)); st=st.filter(ImageFilter.GaussianBlur(6)); sd=ImageDraw.Draw(st)
sd.rounded_rectangle((20,20,20+pw,20+ph),24,fill=(255,214,0,255),outline=(0,0,0),width=4)
sd.text((20+32,20+ph/2),t,font=fs,fill=(0,0,0),anchor='lm')
st=st.rotate(-2,resample=Image.BICUBIC,expand=True)
im.alpha_composite(st,((W-st.width)//2,1130)); im.save('out/overlay_hook.png'); print(pw)
# preview on grey
bg=Image.new('RGBA',(W,H),(90,80,70,255)); bg.alpha_composite(im); bg.convert('RGB').resize((540,960)).save('out/overlay_preview.jpg')
