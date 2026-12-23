# TECCHNEX CAM — LAB 06: control de reintentos de autorización

Corrección local de cliente. No modifica Edge Functions, tablas, políticas, secretos, datos remotos, manifiestos, fotografías ni almacenamiento persistente.

- `tecchnex-inspecciones-license-gate.js`: evita validaciones comerciales simultáneas (single-flight), respeta `retry_after_seconds` en HTTP 429 / `RATE_LIMIT_EXCEEDED`, usa espera conservadora de 60 s si el servidor no informa plazo y 30 s ante HTTP 5xx.
- `cam-inspecciones-remote-viewer-v1.js`: muestra HTTP 429/5xx y tiempo de espera cuando falla lectura o autorización de medios.
- Se conserva el cálculo SHA-256 histórico de LAB 05.

No desplegar ni modificar Supabase.
