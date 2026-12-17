# TECCHNEX CAM-INSPECCIONES — LAB 11: eliminación piloto `claveEv`

## Fuente y alcance
- Fuente: `referencia/index.html` del paquete LAB 10.
- SHA-256 de fuente original: `9411ca8e05c12b7cd3c1c57c71ce15013fa2702ba197a912da45951ba0d4a208`.
- Se retiró exactamente una declaración local: `const claveEv = ...`.
- No se modificaron otras líneas funcionales, módulos externos, datos, Supabase ni Service Worker.

## Validaciones realizadas
1. La declaración objetivo existía exactamente una vez en la fuente original.
2. Se retiró exactamente esa línea.
3. No quedan referencias textuales a `claveEv` en el HTML modificado.
4. Se extrajeron los ocho bloques `<script>` internos y todos superaron `node --check`.
5. El diff registra una única eliminación de línea.

## Resultado
- Eliminación piloto estáticamente segura dentro del ámbito inspeccionado.
- No se realizó prueba E2E en navegador ni validación visual/funcional del panel de resumen.
- No se declara todavía versión estable ni código muerto confirmado globalmente.
- Para aprobar la retirada funcionalmente, abrir el panel/resumen de evaluación de vulnerabilidades con datos reales de prueba y comparar totales, cobertura, pendientes y riesgos con la versión original.

## Reversión
Restaurar `referencia/index.html` desde el paquete LAB 10. No aplicar este cambio directamente a `main` ni a producción hasta completar la validación de navegador.
