"""Crée les versions allégées (WebP, plusieurs largeurs) des photos du site, dans img/l/ et blog/photos/**/l/.
   python3 outils/images.py        -> ne crée que celles qui manquent (demande Pillow)
Le fichier <nom>-<largeur>.webp est ensuite proposé au navigateur par outils/vitesse.mjs, au moment de la mise en ligne.
Une photo remplacée doit changer de nom : le navigateur garde les images un an."""
import glob, os
from PIL import Image
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
IGNORER = ('partage-', 'pay-', 'hero-krousty', 'interface', 'borne-seule')  # aperçus de lien, logos, anciennes pages
def largeurs(f, w):
    n = os.path.basename(f)
    if n.startswith('ecran-'): return [260, 400, 500]
    if n.startswith('metier-'): return [240, 380]
    return ([240] if n.startswith('produit-curtis') else []) + [x for x in (480, 720, 960, 1280) if x < w * .9] + [w]
for f in sorted(glob.glob('img/*.*') + glob.glob('blog/img/*.*') + glob.glob('blog/photos/*.jpg') + glob.glob('blog/photos/sujets/*.jpg') + ['video/film-poster.jpg']):
    if os.path.basename(f).startswith(IGNORER): continue
    im = Image.open(f); nom = os.path.splitext(os.path.basename(f))[0]; d = os.path.join(os.path.dirname(f), 'l')
    for w in largeurs(f, im.width):
        c = '%s/%s-%d.webp' % (d, nom, w)
        if os.path.exists(c): continue
        os.makedirs(d, exist_ok=True)
        r = im if w == im.width else im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
        r.save(c, quality=80, method=6)
        if os.path.getsize(c) >= os.path.getsize(f) and w == im.width: os.remove(c); continue
        print(c, os.path.getsize(f) // 1024, '->', os.path.getsize(c) // 1024, 'Ko')
