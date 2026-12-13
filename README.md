# Tests de estudio

Web personal para estudiar con tests de autoevaluación: preguntas tipo test y preguntas cortas, con la explicación de cada respuesta.

👉 **Web:** https://angelmou42.github.io/tests-estudio/

Temas incluidos:
- **Tema 8 · Genética Evolutiva** (79 tipo test y 31 cortas)
- **Tema 8 · Evolución (banco 2, desde el PDF)** (54 tipo test y 18 cortas): más preguntas sobre las tablas, gráficas y ejemplos de las diapositivas

## Cómo se usa

1. **Elige un tema** en la portada. La barra de cada tema, dividida por bloques, muestra cuánto dominas de cada uno.
2. Configura el test:
   - **Tipo de preguntas:** tipo test, preguntas cortas o mixto.
   - **Qué preguntas:** todas, solo las que no has hecho o solo las que fallaste la última vez.
   - **Bloques** del tema que quieres repasar.
   - **Número de preguntas:** 10, 20, 40 o todas.
3. Responde:
   - **Tipo test:** al elegir una opción ves si es correcta, cuál era la buena y una explicación.
   - **Preguntas cortas:** escribe tu respuesta y pulsa *Corregir*. Se buscan las ideas clave (sin distinguir tildes ni mayúsculas) y verás cuáles has incluido, cuáles faltan y la respuesta modelo. Si crees que tu respuesta era correcta, pulsa **«La tenía bien»**.
   - **Atajos de teclado:** `1`–`4` para responder, `Intro` para pasar a la siguiente y `Ctrl` + `Intro` para corregir una pregunta corta.
4. Al final tienes:
   - la **nota sobre 10** y el **desglose por bloques**;
   - el **repaso de los fallos** y la opción de **repetir solo los fallos**.

**Tu progreso** (la última respuesta a cada pregunta y las notas de tus últimos tests) se guarda en el navegador de cada dispositivo. Se puede borrar desde la página de cada tema.

Funciona en el móvil y se adapta al modo oscuro.

## Añadir un tema nuevo a partir de un PDF

La web no usa ninguna API ni API key: los temas nuevos los crea **Claude Code** con tu plan de Claude, sin coste aparte.

1. Abre Claude Code en este repositorio (o pásale el enlace del repo) y adjunta el PDF de apuntes o diapositivas.
2. Pídele, por ejemplo: *«Añade un tema nuevo a la web a partir de este PDF»*.
3. Claude lee el PDF (texto, tablas y figuras) y sigue las instrucciones de [`CLAUDE.md`](CLAUDE.md):
   - crea `data/<tema>.js` con unas 40–60 preguntas tipo test y 15–25 cortas;
   - lo enlaza en `index.html`;
   - lo prueba y lo sube a GitHub.
4. GitHub Pages actualiza la web en uno o dos minutos.

El PDF no se sube al repositorio.

### Por Discord

También se le puede mandar el PDF a un bot de Discord, que solo atiende a las personas autorizadas. Una sesión de Claude Code abierta en este repositorio, en el PC que esté encendido, lo recoge, crea el tema y responde cuando ya está en la web.
- Si el PC estaba apagado, los PDFs se recogen al volver a abrir la sesión.
- Discord sin Nitro admite archivos de hasta 10 MB: un PDF más grande hay que comprimirlo antes.

Para preparar otro PC con Windows (programas, sesión de GitHub, token del bot y lista de acceso), ejecuta en PowerShell:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\configurar-pc.ps1
```

## Exportar e importar temas

- **Exportar** (en cada tema) descarga el tema como archivo `.json`, para guardarlo o pasárselo a alguien.
- **Importar .json** carga un tema exportado. Los temas importados se guardan solo en el navegador donde los importas (`localStorage`) y se pueden **renombrar** y **borrar**.

## Detalles técnicos

- Web estática sin backend ni compilación: `index.html`, `styles.css`, `app.js` y un archivo por tema en `data/`.
- Sin librerías externas.

### Formato de las preguntas

```js
// Tipo test
{ b: "bloque", q: "enunciado", o: ["A", "B", "C", "D"], a: 0, e: "explicación" }
// Pregunta corta: k = ideas clave (basta una variante de cada grupo), r = respuesta modelo
{ b: "bloque", q: "pregunta", k: [["idea 1", "variante"], ["idea 2"]], r: "respuesta modelo" }
```

Un archivo exportado tiene esta forma:

```json
{ "app": "tests-estudio", "version": 1,
  "temas": [ { "titulo": "…", "descripcion": "…", "bloques": { "clave": "Nombre" }, "test": [ … ], "cortas": [ … ] } ] }
```
