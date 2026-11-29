# Web de filtros: primera versión

## Cómo probarla

Abrir `index.html` con doble clic **no funciona**: el navegador bloquea `fetch()` y los módulos (`import`) cuando la página se abre como archivo. Hace falta un servidor local, que con Python es una línea:

```bash
cd web
python3 -m http.server 8000
```

y luego abrir <http://localhost:8000>. En GitHub Pages funcionará sin hacer nada.

## Qué hace cada archivo

| Archivo | Papel |
|---|---|
| `data/universidades.json` | Lista de universidades (de momento solo la UJI). |
| `data/uji.json` | Informática 1.º (estudio 269) y Matemática Computacional 2.º (estudio 223), unidos desde `scrapeos/`. |
| `datos.js` | Carga los JSON y responde preguntas: qué cursos tiene un estudio, qué asignaturas tiene un curso. |
| `generarXML.js` | Lógica pura. Dos plantillas (`PLANTILLA_FEED` y `PLANTILLA_ENTRY`) con huecos `{{codigo}}`, `{{etiqueta}}`… La función `rellenar()` los sustituye; `generarXML()` rellena una `PLANTILLA_ENTRY` por asignatura y las mete en el feed. Da exactamente el mismo XML que `generar_xml.py`. |
| `app.js` | Interfaz. Todo lo elegido vive en el objeto `estado`; cada cambio lo actualiza y vuelve a pintar. La vista previa de etiquetas (planas, `Nombre - código`) usa la misma función `textoEtiqueta()` que el XML. |
| `index.html`, `estilos.css` | Estructura y estilo. Los colores están en variables al principio del CSS (claro y oscuro). |

Nota: la carpeta `data/` está dentro de `web/` (y no al lado, como dice §3) porque GitHub Pages solo publica la raíz del repo o `/docs`, y así la web es autocontenida.

## Tu parte: opción "Saltar la bandeja de entrada"

Que el usuario pueda marcar una casilla para que los correos vayan directos a su etiqueta sin pasar por la bandeja de entrada.

1. **`index.html`**: añade un paso más al formulario (copia uno de los `<fieldset class="paso">`) con un `<input type="checkbox" id="chk-archivar">`.
2. **`generarXML.js`**: `generarXML` ya recibe un objeto de opciones `{ idioma, fecha }`. Añádele `archivar = false`. Cuando sea `true`, cada entrada debe llevar esta línea extra antes de `</entry>`:
   ```xml
   <apps:property name='shouldArchive' value='true'/>
   ```
   Pista: puedes poner un hueco `{{extra}}` en `PLANTILLA_ENTRY` y rellenarlo con esa línea o con `""`.
3. **`app.js`**: en `descargar()`, pasa `archivar: $("chk-archivar").checked`.

Para comprobarlo, descarga un archivo con la casilla marcada y otro sin marcar y compáralos (`diff a.xml b.xml`).

## Versiones de diseño en un solo archivo (`disenos/`)

`disenos/90s.html` y `disenos/moderno-*.html` (cinco estilos: impreso, periódico, terminal, fichero y bauhaus) se abren con doble clic. Llevan dentro el CSS, los datos y la misma lógica que la web normal. No se editan a mano:

- La de los 90 sale de `disenos/plantillas/90s.html`.
- Las modernas comparten la estructura `disenos/plantillas/moderno/base.html`; cada estilo es solo un `.css` en esa carpeta. Para añadir un sexto estilo basta con crear otro `.css`.
- Después de cambiar algo: `python3 disenos/construir.py`.

`disenos/desplegable.js` (solo para estas versiones; la web publicada no lo usa) cambia el `<select>` del navegador (cuya lista no se puede pintar con CSS) por uno propio. El `<select>` sigue ahí, oculto: app.js lo rellena y escucha su `change` como siempre, así que no ha hecho falta tocar app.js.
