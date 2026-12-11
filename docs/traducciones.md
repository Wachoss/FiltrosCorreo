# Traducciones de asignaturas

Los nombres de asignatura en **castellano (`es`) e inglés (`en`) son traducciones propias del proyecto, no oficiales de la UJI**. El SIA solo publica el nombre en valenciano (`va`), que es el único dato oficial.

- **Tabla:** `herramientas/traducciones_asignaturas.tsv` (valenciano ⇥ castellano ⇥ inglés). Hay una fila por nombre distinto (2.079), y se aplica a las 2.815 asignaturas del JSON.
- **Aplicarla:** `python3 herramientas/aplicar_traducciones.py` rellena `nombre.es` y `nombre.en` en `web/data/uji.json` sin tocar códigos ni valenciano. Si una asignatura no está en la tabla, la lista al final y deja solo el valenciano.
- **Marca en los datos:** el JSON lleva `traduccionesPropias` en el nivel superior.
- **Revisar:** corregir la fila en el `.tsv` y volver a ejecutar el script. Los nombres que en el SIA ya están en inglés (p. ej. `UJI - Data Science`) se mantienen en `en` y se traducen en `es`.
- **Al re-scrapear el SIA:** los nombres nuevos que no estén en la tabla saldrán sin traducir; añadir sus filas y ejecutar el script.
