import sys,glob,resvg_py
svg=open(sys.argv[1]).read()
z=float(sys.argv[3]) if len(sys.argv)>3 else 1
out=resvg_py.svg_to_bytes(svg_string=svg,font_files=glob.glob('/home/user/research/fonts/*.ttf'),skip_system_fonts=True,zoom=int(z) )
open(sys.argv[2],'wb').write(bytes(out))
