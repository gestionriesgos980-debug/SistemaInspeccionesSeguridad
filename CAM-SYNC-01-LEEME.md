# TECCHNEX CAM-SYNC-01 — LAB14

## Cambio de esta entrega
- Se agregó el botón `Consultar ficha remota (solo lectura)`.
- Se agregó un panel de vista previa que presenta la identidad remota, datos básicos, cantidad de registros relacionados y desglose por tipo.
- La vista utiliza únicamente los registros ya consultados por `LIST`.
- La vista no llama funciones adicionales, no descarga fotografías, no importa datos y no escribe en IndexedDB, localStorage ni Supabase.

## Archivos modificados
- `index.html`
- `cam-inspecciones-sync-client-v1.js`

## Validación realizada
- `node --check cam-inspecciones-sync-client-v1.js`: aprobado.
- Verificación de presencia de IDs y handler: pendiente de prueba manual en navegador.
- No se ejecutaron llamadas a Supabase.
- No se modificó el laboratorio original, GitHub ni producción.

## Limitaciones
- Esta entrega es una vista previa remota de metadatos y conteos.
- No es todavía una ficha completa con fotografías ni un editor remoto.
- No implementa UPDATE, sincronización bidireccional ni Realtime.

## Ajuste de evento de vista previa
- Se añadió delegación de eventos a nivel de documento para el botón de consulta remota.
- Se muestra un estado visible de éxito o error al pulsar.
- Sigue siendo una operación de solo lectura.
- `node --check`: aprobado después del ajuste.

## CAM-SYNC-01 V3 — detalle remoto de solo lectura
- La ficha ahora permite desplegar cada registro relacionado y revisar sus campos de payload.
- Se agregó un desplegable del manifiesto fotográfico con identificador, referencia al hallazgo y hash disponible.
- Los valores remotos se insertan mediante `textContent` y nodos DOM; no se interpretan como HTML.
- Se filtran claves con nombres que sugieren secretos, tokens, contraseñas o credenciales.
- Las imágenes todavía no se descargan ni se muestran; solo se presenta el manifiesto.
- La operación sigue usando los datos obtenidos por LIST y no ejecuta importación ni escrituras.
- `node --check cam-inspecciones-sync-client-v1.js`: aprobado.

## CAM-SYNC-02 — visualización fotográfica remota (solo lectura)
- Se agregó el botón `Ver fotografías remotas y verificar SHA-256`.
- Usa la Edge Function existente `tecchnex-cam-inspecciones-media-read` con `record_sync_id` y `expected_key`.
- Comprueba identidad funcional, manifiesto, IDs, hashes, tamaño y MIME antes de mostrar cada imagen.
- Las imágenes se descargan en memoria del navegador mediante URLs temporales y Object URLs; no se escriben en IndexedDB/localStorage ni se incorporan a la inspección.
- Las URLs temporales se revocan al volver a cargar la vista fotográfica.
- No se cambió la Edge Function ni se ejecutaron llamadas a Supabase durante la preparación del ZIP.
- `node --check cam-inspecciones-sync-client-v1.js`: aprobado.
- Prueba funcional remota pendiente en navegador con sesión autorizada.

## CAM-SYNC-MOBILE-01 — ajuste de posición de tarjeta
- En pantallas de hasta 700 px, la tarjeta flotante de sincronización se mueve de la esquina inferior a la parte superior derecha.
- Se limita su altura y el contenido expandido tiene desplazamiento interno.
- No se modifican botones de inspección, formularios, lógica de guardado ni eventos.
- Objetivo: liberar la zona inferior donde aparecen los botones Guardar/Cancelar en el celular.
- Prueba funcional pendiente en teléfono real.
