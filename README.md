# FiltrosCorreo

Web para generar filtros de Gmail por asignatura: eliges **universidad → estudio → curso → asignaturas** y descargas un `.xml` que, al importarlo en Gmail, crea una etiqueta por asignatura y mete en ella los correos cuyo asunto lleva su código (p. ej. `BI2221`).

> **Proyecto no oficial de estudiantes.** No está relacionado con ninguna universidad ni usa su marca.

De momento solo incluye la Universitat Jaume I (UJI), con los datos públicos del SIA.

## Estructura

| Carpeta | Qué hay |
|---|---|
| `web/` | La web estática (HTML + CSS + JS puro). Es lo único que se publica. |
| `web/data/` | Los JSON con estudios y asignaturas que carga la web. |
| `scrapers/` | Scripts en Python y datos descargados del SIA. |
| `disenos/` | Pruebas de estilo de la web (`python3 disenos/construir.py` las genera). |
| `docs/` | Notas de desarrollo. |

## Probarla en local

```bash
cd web
python3 -m http.server 8000
```

y abrir <http://localhost:8000>.
