# Instrucciones para Claude: añadir un tema desde un PDF

Esta web (GitHub Pages, repo `angelmou42/tests-estudio`) no llama a ninguna API. Los temas nuevos los crea Claude Code, que usa el plan del usuario: el usuario le pasa un PDF y Claude genera las preguntas, las añade al repo y lo sube.

## Procedimiento

1. Lee el PDF completo (con la herramienta Read, por tramos de 20 páginas como máximo), incluidas tablas, figuras y diagramas.
2. Crea `data/<slug>.js` con la forma de `data/tema8.js`:
   ```js
   window.TEMAS_INCLUIDOS = window.TEMAS_INCLUIDOS || [];
   window.TEMAS_INCLUIDOS.push({ id: "<slug>", titulo, descripcion, bloques: {clave: "Nombre"}, test: [...], cortas: [...] });
   ```
   El `id` debe ser único y no cambiar nunca.
3. Enlázalo en `index.html` con un `<script src="data/<slug>.js"></script>` antes de `app.js`.
4. Comprueba que el archivo carga sin errores: abre la web en local y mira que el tema aparece con todas sus preguntas. `app.js` descarta las preguntas mal formadas y avisa en la consola.
5. Haz commit y `git push` a `main`. GitHub Pages se actualiza en uno o dos minutos.
6. No subas nunca el PDF al repositorio.

## Formato de las preguntas

- Tipo test: `{b, q, o:[4 opciones], a: índice de la correcta (0–3), e: explicación}`
- Cortas: `{b, q, k:[[variantes de cada idea clave]], r: respuesta modelo}`

## Reglas para generar las preguntas

- Básalas solo en el contenido del PDF: texto, tablas y figuras. No inventes nada.
- Todo en español.
- Título breve (por ejemplo «Tema 5 · Inmunología») y una descripción de una frase.
- Usa de 4 a 8 bloques que sigan el orden del documento. La clave va en minúsculas, sin espacios ni tildes, y el nombre es breve.
- Entre 40 y 60 preguntas tipo test, repartidas por bloques en proporción a su peso en el documento.
  - Cada una con 4 opciones plausibles, del mismo estilo y de longitud parecida, y una sola correcta.
  - Varía la posición de la correcta: la web baraja las opciones al mostrarlas.
  - Nada de «todas/ninguna de las anteriores».
- `e`: 1–3 frases que expliquen por qué la correcta lo es y por qué fallan las demás, con el dato concreto del documento.
- Entre 15 y 25 preguntas cortas: definir, comparar, enumerar, explicar un ejemplo o un proceso.
- `k`: de 2 a 5 ideas clave por pregunta, cada una con 1 a 6 variantes.
  - Las variantes son palabras o expresiones muy cortas (1–3 palabras). Incluye la versión sin tilde y raíces que cubran variaciones, por ejemplo `["selección","seleccion","selecc"]`.
  - La corrección busca si la respuesta contiene alguna variante, sin distinguir tildes ni mayúsculas, así que nada de frases largas.
  - La primera variante es la que se muestra al alumno.
- `r`: respuesta modelo completa y concisa.
- Mezcla preguntas de memoria (definiciones, autores, fechas, ejemplos, datos) con preguntas de comprensión y aplicación.
- No preguntes por el formato del documento: números de diapositiva, logotipos, nombre del profesor, calendario del curso.
