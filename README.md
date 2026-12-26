# Gintoki en 18 de Julio

![Tiempo en Montevideo](montevideo.png)

El PNG de 1000 × 460 incluye temperatura en °C, sensación térmica, humedad y viento. La imagen se genera en GitHub Actions a los minutos 13 y 43 de cada hora. Si falla la consulta se conserva la última imagen válida. Puede haber demoras por la cola de GitHub y la caché de AniList.

## Publicar gratis desde la web

1. Creá un repositorio público en https://github.com/new llamado montevideo-clima. Elegí la rama principal predeterminada y dejalo vacío.
2. Descomprimí el ZIP. Elegí **uploading an existing file** en GitHub. Arrastrá la carpeta art junto a weather.mjs y README.md a la raíz del repositorio. Pulsá **Commit changes**.
3. En **Actions**, elegí **set up a workflow yourself**. Nombrá el archivo clima.yml dentro de .github/workflows y pegá el contenido de la copia clima.txt del ZIP. Guardá con **Commit changes** en la rama predeterminada. Si ya subiste la carpeta oculta .github junto con el proyecto, omití este paso.
4. En **Actions → Clima de Montevideo**, abrí la última ejecución. Cuando termine en verde, copiá el código de **Summary** en la sección **About** de AniList. Si no aparece una ejecución, elegí **Run workflow**.

Para cambiar la foto, reemplazá art/montevideo.jpg con otra foto horizontal. Para reactivar las actualizaciones si GitHub las suspende por inactividad, abrí el flujo y elegí **Enable workflow**. No hace falta configurar GitHub Pages ni ingresar claves.

## Créditos

- [Open-Meteo](https://open-meteo.com/) · datos meteorológicos [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), redondeados y traducidos a descripciones breves.
- [Plaza Independencia de Montevideo](https://commons.wikimedia.org/wiki/File:Plaza_Independencia_de_Montevideo.jpg), Tomás Jorquera Sepúlveda · [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/). Recorte, ajuste de color y fotomontaje.
- Íconos de [Noto Color Emoji](https://github.com/googlefonts/noto-emoji) · SIL Open Font License 1.1.
- [Imagen de Gintoki](https://sciencesensei.com/wp-content/uploads/2023/10/gintama-1f95651.jpg) de Gintama, recortada y adaptada para el montaje. Diseño de fans sin afiliación oficial.
