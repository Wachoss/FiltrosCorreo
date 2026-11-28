# Itinerarios y menciones de los grados (SIA UJI, curso 2026/2027)

Scrapeado el 2026-11-05 con WebFetch desde `/sia/rest/publicacion/2026/estudio/{ID}/itinerarios`.
Un archivo por estudio: `{ID}.txt` con líneas `tipo|nombre|codigo1,codigo2,...`
(`tipo` = `itinerari` o `mencio`). `NONE` = el grado no tiene ni itinerarios ni menciones.

- 28 de 63 grados tienen itinerarios o menciones (35 no tienen).
- Una asignatura puede estar en varios itinerarios (p. ej. TI0925 está en los 9 de Traducción).
- Las menciones pueden incluir obligatorias y prácticas, no solo optativas (Primaria 237, Psicología 219/268).

## Cosas a revisar
- **Nombres en inglés** en 208 (Química), 259 (Comunicació Audiovisual) y 263 (Estudis Anglesos):
  así salen en el SIA (263 es un grado en inglés; en los otros dos puede que la herramienta los tradujera).
- **Planes nuevos** (249, 252, 256, 259, 262–276): muchos códigos aún no están en `raw/`
  porque esos planes solo publican los primeros cursos. Se completarán cuando se publiquen.
- 205: EA0935 y EA0936 no están en `raw/205.txt` (seguramente no se ofertan este curso).
- 220: EQ1099 no está en `raw/220.txt`.
