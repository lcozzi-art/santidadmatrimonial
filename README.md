# Santidad Matrimonial

Sitio estático con las fichas de esposos y matrimonios santos, beatos, venerables y siervos de Dios, a partir de la planilla "Santos Casados base de datos" del podcast Caminos de Santidad Matrimonial.

- `index.html`, `styles.css`, `app.js`: el sitio (sin dependencias ni paso de compilación).
- `data/matrimonios.json`: las 523 fichas y los 39 episodios, generados desde la planilla.
- `img/`: fotos principales copiadas de Drive y reducidas a 720 px.

Las fichas sin foto propia usan la miniatura de YouTube del podcast o video, y si no hay ninguno, un emblema.

## Reseñas del santoral

`data/resenas.json` tiene la reseña de cada ficha (por id) sacada de los PowerPoint "Santoral de Laicos Casados - <Mes>.pptx", y se muestra en la ficha como "Su historia". Va aparte de `data/matrimonios.json` para que regenerar la planilla no la borre.

Para agregar o actualizar meses: `python3 herramientas/extraer-resenas.py "Santoral de Laicos Casados - Enero.pptx" ...` (necesita `pip install python-pptx`). Lista las diapositivas que no pudo emparejar con una ficha; se corrigen en la tabla `MANUAL` del script.

La versión en inglés lee `data/resenas-en.json` (configurado en `i18n-en.js` como `resenas:`): mismas claves, solo `texto`, con un párrafo por cada párrafo del español. Si se agrega o cambia una reseña en español, hay que agregar o corregir su traducción ahí; mientras falte, la ficha en inglés muestra el texto en español con la aclaración "(in Spanish)". El renglón "Family" se traduce solo, en `datosTxt` de `app.js`.

## Publicar en GitHub Pages

El sitio se publica solo con el workflow `.github/workflows/publicar.yml` cada vez que algo entra en `main` (en el repositorio: Settings → Pages → Source: "GitHub Actions"). Antes de publicar, el workflow corre `herramientas/versionar.py`, que completa las versiones de caché (ver más abajo). El dominio `santidadmatrimonial.org` se configura en Settings → Pages → Custom domain.

## Actualizar los datos

Volver a exportar la planilla y regenerar `data/matrimonios.json` (y las fotos nuevas en `img/`).

## Links para compartir (vista previa con foto)

WhatsApp, Facebook, Telegram y X no leen lo que va después de `#`, así que un link como `santidadmatrimonial.org/#m192` muestra siempre la vista previa general del sitio. Por eso cada ficha tiene además una página chica en `m/<id>/` (y `en/m/<id>/`, `fr/m/<id>/`, `it/m/<id>/`, `pt/m/<id>/`) con la foto, el nombre, la descripción y la fecha de culto de esa ficha, sin rótulo (los siervos de Dios, sin fecha) en las etiquetas Open Graph; al abrirla, lleva enseguida a la ficha (`/#m<id>`). El botón "Compartir" de cada ficha da ese link (en el celular abre el menú de compartir; en la computadora lo copia).

Como imagen de la vista previa, cada página usa `og/<id>.jpg`: la foto de la ficha centrada en una imagen de 1200×630 con los costados del color del borde de la foto (las fichas sin foto usan `og/sitio.jpg`). Así WhatsApp muestra siempre la foto grande arriba, aunque la foto original sea chica o vertical; con la foto original, esas fichas salían con una miniatura al costado.

Esas páginas (y las imágenes de `og/`) se generan con `python3 herramientas/generar-fichas.py` (necesita `pip install pillow`). Correrlo después de cambiar `data/matrimonios.json`, `data/<idioma>.json` o las fotos de `img/`. WhatsApp y Facebook guardan la vista previa de cada link por un tiempo: si se cambia la foto de una ficha ya compartida, Facebook la actualiza con su [depurador de contenido compartido](https://developers.facebook.com/tools/debug/).

## Caché de los navegadores

`index.html` (y las versiones en otros idiomas) cargan `styles.css?v=dev`, `i18n-<idioma>.js?v=dev` y `app.js?v=dev`, y `app.js` lee los `data/*.json` y las fotos con `?v=` + `DATOS_V` (también `"dev"`). **No hay que cambiar esas versiones a mano**: al publicar, `herramientas/versionar.py` las reemplaza por una huella del contenido (`DATOS_V`, de todo `data/` e `img/`; cada archivo, de sí mismo). Así, cuando cambia un archivo, los celulares descargan el nuevo, y dos PR abiertos a la vez no chocan por la versión.

## Versión en inglés

El sitio en inglés está en `/en/` y comparte las fotos, los datos y `app.js` con el español.

- `en/index.html` se genera desde `index.html`: después de cambiar textos en `index.html`, correr `python3 herramientas/generar-en.py`. Si un texto nuevo o cambiado no tiene traducción, el script lo lista; se agrega en la tabla `TEXTOS` del script.
- Los textos que arma `app.js` (botones, filtros, números) se traducen en `i18n-en.js`. Un texto nuevo en `app.js` se escribe como `t("texto en español")` y se agrega su traducción ahí.
- Las fichas y los episodios se traducen en `data/en.json`, por id. Si una ficha no tiene traducción, se muestra en español. `python3 herramientas/revisar-traduccion.py en` lista las fichas nuevas o cuyo texto en español cambió desde que se tradujeron.

## Versión en francés

Igual que la inglesa, en `/fr/`: `fr/index.html` se genera con `python3 herramientas/generar-fr.py` (tabla `TEXTOS` en el script), los textos de `app.js` están en `i18n-fr.js`, las fichas y episodios en `data/fr.json` (revisar con `python3 herramientas/revisar-traduccion.py fr`) y las reseñas en `data/resenas-fr.json`. Las reseñas que no estén ahí se muestran en español con la aclaración "(en espagnol)".

## Versión en italiano

Igual que la francesa, en `/it/`: `it/index.html` se genera con `python3 herramientas/generar-it.py`, los textos de `app.js` están en `i18n-it.js`, las fichas y episodios en `data/it.json` (revisar con `python3 herramientas/revisar-traduccion.py it`) y las reseñas en `data/resenas-it.json`. Las reseñas que no estén ahí se muestran en español con la aclaración "(in spagnolo)". La pestaña Películas está oculta en italiano (como en inglés y francés) hasta que haya versiones en ese idioma.

## Versión en portugués

Igual que la italiana, en `/pt/` (portugués de Brasil): `pt/index.html` se genera con `python3 herramientas/generar-pt.py`, los textos de `app.js` están en `i18n-pt.js`, las fichas y episodios en `data/pt.json` (revisar con `python3 herramientas/revisar-traduccion.py pt`) y las reseñas en `data/resenas-pt.json`. Las reseñas que no estén ahí se muestran en español con la aclaración "(em espanhol)". La pestaña Películas está oculta en portugués, como en las otras versiones no españolas.

Cada versión muestra arriba a la derecha los otros idiomas (ES · EN · FR · IT · PT). Al agregar textos a `index.html`, correr los cuatro scripts `generar-*.py`.

## Galería de fotos (fichas destacadas)

`data/galerias.json` tiene, por id de ficha, las fotos extra que se muestran en la ficha como "Galería" (miniaturas bajo el título y un visor a pantalla completa con flechas, deslizar y teclado). La foto principal (`img/<id>.jpg`) no se repite en la galería: si está también en la carpeta Destacadas, se omite. Si una ficha no está en el archivo, se ve como siempre.

Las fotos salen de Drive: `Santidad Matrimonial > Biografias > [Apellido] > Destacadas`. Se copian a `img/galeria/<id>/1.jpg, 2.jpg…`, reducidas a 1200 px como máximo. El orden lo da el número al principio del nombre del archivo ("1- …", "4- …"; las que no tienen número van al final) y el epígrafe es el resto del nombre, sin el número ni la extensión. Cada foto lleva el epígrafe en español (`texto`) y traducido en `en`, `fr`, `it` y `pt`; cada versión del sitio muestra el de su idioma (si falta, el español). Va aparte de `data/matrimonios.json` para que regenerar la planilla no la borre.

## Noticias (recuadro al inicio)

`data/noticias.json` tiene las noticias que se muestran en el recuadro "Noticias", arriba de los filtros. Se ven las 3 más recientes (por `fecha`) y "Ver todas" despliega el resto; si el archivo está vacío (`[]`), el recuadro no aparece. Cada noticia lleva `fecha` (AAAA-MM-DD), `fuente` (el medio, opcional), `titulo`, `texto` (dos o tres líneas), `link` (una nota de afuera, una ficha como `#m22` o una página del sitio) y `foto` (opcional: la imagen para compartir de la nota o una de `img/`). Las traducciones van en `en`, `fr`, `it` y `pt` con `titulo` y `texto`; si faltan, esa versión muestra el español.
