# Celia English Studio · Pronunciación A1

[Abre Pronunciación A1](https://missceteach-gif.github.io/celia-phonetics/).
Las fichas por sonido comparten el diseño y los ejercicios de la vocal A. Incluyen clips independientes, frases, QR y progreso local. El repositorio también publica los ejercicios NEF de las unidades 1–3 y otras actividades A1.

## Desarrollo

Con Node 22 o superior, ejecuta `npm install --ignore-scripts` y `npm run build`. GitHub Pages publica `dist` con el flujo existente.

- `src/portable` contiene la versión actual de pronunciación.
- `src/portable/media/manifest.json` verifica el paquete que contiene los archivos de audio y los QR.
- `a1/pronunciation/worksheet-a` es la ficha original adicional de la A. Otros ejercicios adicionales siguen enlazados en Celia English Studio.
- Las páginas practican y corrigen en el navegador. Los resultados docentes y las credenciales se gestionan fuera de este repositorio.

Materiales educativos aportados por la docente. Los ejemplos sin grabación original están identificados como voz de práctica.

Los recortes de MORE /ɔː/ en `src/portable/media/recuts` proceden de la pista 44. Las voces de práctica de *full*, *fool*, *got* y *duck* se generaron con el modelo Piper `en_GB-cori-medium`, entrenado con la voz de Cori Samuel para [Hi-Fi TTS](https://www.openslr.org/109/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
