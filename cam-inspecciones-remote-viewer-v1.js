/* TECCHNEX CAM · Visor remoto independiente V1 · Solo lectura.
 * No escribe en Supabase, localStorage ni IndexedDB.
 * Las fotografías se conservan únicamente en memoria mediante Blob URLs.
 */
(function () {
  "use strict";
  const READ_FUNCTION = "tecchnex-cam-inspecciones-read";
  const MEDIA_FUNCTION = "tecchnex-cam-inspecciones-media-read";
  const $ = (id) => document.getElementById(id);
  let selectedPackage = null;
  let photoUrls = [];
  let busy = false;

  const normalize = (v) => String(v || "").trim().replace(/\s+/g, " ").toLowerCase();
  const identityKey = (p) => {
    const date = String(p?.fecha || p?.fechaInspeccion || "").slice(0, 10);
    const place = normalize(p?.nombrePuesto || p?.puesto || p?.cliente);
    return date && place ? `${date}|${place}` : "";
  };
  const setText = (node, value) => { if (node) node.textContent = value; };
  function releasePhotoUrls() {
    photoUrls.forEach((url) => URL.revokeObjectURL(url));
    photoUrls = [];
  }
  function status(message, isError) {
    const node = $("camSyncRemotePreviewV1");
    setText(node, message);
    if (node) node.style.borderColor = isError ? "#b91c1c" : "#dbe5ef";
  }
  async function clientAndSession() {
    const client = window.TECCHNEX_SUPABASE_CLIENT;
    if (!client?.auth?.getSession || !client?.functions?.invoke) throw new Error("El cliente central de Supabase no está disponible.");
    const { data, error } = await client.auth.getSession();
    if (error || !data?.session?.access_token) throw new Error("La sesión autenticada no está disponible. Vuelve a iniciar sesión.");
    return client;
  }
  async function readFunctionError(error) {
    const statusCode = Number(error?.context?.status || 0);
    let body = null;
    try { const response = error?.context; if (response && typeof response.clone === "function") body = await response.clone().json(); else if (response && typeof response.json === "function") body = await response.json(); } catch (_) {}
    const code = String(body?.code || "");
    const retry = Number(body?.retry_after_seconds || 0);
    if (statusCode === 429 || code === "RATE_LIMIT_EXCEEDED") return `Límite temporal de autorización alcanzado (HTTP 429). ${retry > 0 ? `Espera ${retry} segundos` : "Espera antes de reintentar"}; no se modificó información.`;
    if (statusCode >= 500) return `Servicio remoto temporalmente no disponible (HTTP ${statusCode}). No se modificó información.`;
    return `Solicitud remota rechazada${statusCode ? ` (HTTP ${statusCode})` : ""}${code ? `: ${code}` : ""}.`;
  }
  async function fetchAllRemoteRecords(client) {
    const records = [];
    let cursor = null;
    let continuationToken = null;
    for (let page = 0; page < 1000; page++) {
      const body = { mode: "LIST", page_size: 50 };
      if (cursor) body.cursor = cursor;
      if (continuationToken) body.continuation_token = continuationToken;
      const { data, error } = await client.functions.invoke(READ_FUNCTION, { body });
      if (error) {
        const detail = await readFunctionError(error);
        throw new Error(`No fue posible recuperar la página ${page + 1}. ${detail}`);
      }
      if (!data || data.ok !== true || data.code !== "RECORD_PAGE_RECOVERED" ||
          !Array.isArray(data.records) || typeof data.continuation_token !== "string" ||
          !data.continuation_token || !Number.isInteger(data.page_size) ||
          data.page_size < 1 || data.page_size > 50) {
        throw new Error(`Respuesta de recuperación no válida en página ${page + 1}: ${String(data?.code || "RESPUESTA_INVALIDA")}`);
      }
      records.push(...data.records);
      continuationToken = data.continuation_token;
      const next = data.next_cursor;
      if (!next) return records;
      if (!continuationToken || typeof next.updated_at !== "string" || typeof next.sync_id !== "string") throw new Error("La paginación remota devolvió un cursor incompleto.");
      cursor = next;
    }
    throw new Error("Se alcanzó el límite de páginas; lectura detenida por seguridad.");
  }
  async function getSelectedPackage() {
    const select = $("camSyncRemoteInspectionV1");
    const option = select?.selectedOptions?.[0];
    if (!option || !select.value) throw new Error("Primero selecciona una inspección del directorio remoto.");
    const parts = option.textContent.split(" · ");
    const date = String(parts[0] || "").trim();
    const place = normalize(parts.slice(1, -1).join(" · "));
    if (!date || !place) throw new Error("No se pudo identificar la inspección seleccionada. Vuelve a consultar el directorio.");
    const client = await clientAndSession();
    const records = await fetchAllRemoteRecords(client);
    const active = records.filter((r) => r && !r.deleted_at);
    const roots = active.filter((r) => r.record_type === "inspeccion" && !r.parent_sync_id);
    const root = roots.find((r) => String(r.payload?.fecha || r.payload?.fechaInspeccion || "").slice(0, 10) === date &&
      normalize(r.payload?.nombrePuesto || r.payload?.puesto || r.payload?.cliente) === place);
    if (!root) throw new Error("La inspección seleccionada ya no aparece en el directorio remoto. Actualiza la lista.");
    const related = active.filter((r) => String(r.parent_sync_id || "") === String(root.record_sync_id));
    const manifest = Array.isArray(root.payload?._tecchnex_media_manifest_v1?.photos) ? root.payload._tecchnex_media_manifest_v1.photos : [];
    return { client, record: root, related_records: related, photo_manifest: manifest };
  }
  function summarizePackage(item) {
    const p = item.record.payload || {};
    const counts = {};
    item.related_records.forEach((r) => { const t = String(r.record_type || "otro"); counts[t] = (counts[t] || 0) + 1; });
    const general = {
      fecha: p.fecha || p.fechaInspeccion || "No indicada",
      puesto: p.nombrePuesto || p.puesto || p.cliente || "No indicado",
      idControl: p.idControl || p.idInforme || "No indicado",
      identidadRemota: item.record.record_sync_id,
      version: item.record.version ?? "No indicada",
      totalRegistrosRelacionados: item.related_records.length,
      tiposRelacionados: counts,
      fotografiasDeclaradas: item.photo_manifest.length
    };
    const grouped = {};
    item.related_records.forEach((r) => {
      const type = String(r.record_type || "otro");
      if (!grouped[type]) grouped[type] = [];
      grouped[type].push(r.payload || {});
    });
    const lines = ["FICHA REMOTA · SOLO LECTURA", "", "DATOS GENERALES", JSON.stringify(general, null, 2)];
    ["hallazgo", "matriz_riesgos", "matriz_cliente", "checklist", "resultado_checklist", "vulnerabilidad"].forEach((type) => {
      lines.push("", `${type.toUpperCase()} (${(grouped[type] || []).length})`);
      (grouped[type] || []).forEach((payload, i) => lines.push(`${i + 1}. ${JSON.stringify(payload)}`));
    });
    const otherTypes = Object.keys(grouped).filter((t) => !["hallazgo", "matriz_riesgos", "matriz_cliente", "checklist", "resultado_checklist", "vulnerabilidad"].includes(t));
    otherTypes.forEach((type) => {
      lines.push("", `${type.toUpperCase()} (${grouped[type].length})`);
      grouped[type].forEach((payload, i) => lines.push(`${i + 1}. ${JSON.stringify(payload)}`));
    });
    lines.push("", "ESTADO: datos consultados directamente desde Supabase. No se importaron ni guardaron localmente.");
    return lines.join("\n");
  }
  async function openRemoteInspection() {
    const item = await getSelectedPackage();
    selectedPackage = item;
    releasePhotoUrls();
    const preview = $("camSyncRemotePreviewV1");
    setText(preview, summarizePackage(item));
    if (preview) preview.style.borderColor = "#15803d";
    const photoNode = $("camSyncRemotePhotoResultsV1");
    setText(photoNode, `Inspección identificada: ${item.record.record_sync_id}\nFotografías declaradas: ${item.photo_manifest.length}. Pulsa «Ver fotografías remotas» para solicitarlas de forma temporal.`);
  }
  async function sha256LegacyDataUrl(blob) {
    // Contrato histórico TECCHNEX: SHA-256 del Data URL completo reconstruido
    // desde el Blob descargado, conservando MIME y bytes de la imagen.
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("No se pudo reconstruir el Data URL para verificar la fotografía."));
      reader.readAsDataURL(blob);
    });
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(dataUrl));
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
  }
  async function showRemotePhotos() {
    const item = selectedPackage || await getSelectedPackage();
    selectedPackage = item;
    releasePhotoUrls();
    const node = $("camSyncRemotePhotoResultsV1");
    setText(node, "Solicitando autorización temporal de lectura de fotografías…");
    if (!item.photo_manifest.length) { setText(node, "Esta inspección no declara fotografías en su manifiesto remoto."); return; }
    const key = identityKey(item.record.payload);
    const declared = item.record.payload?._tecchnex_media_manifest_v1;
    if (!key || !declared || declared.completed !== true || declared.inspection_sync_id !== item.record.record_sync_id ||
        !Array.isArray(declared.photos) || declared.photos.length !== item.photo_manifest.length) {
      throw new Error("El manifiesto fotográfico está incompleto o no corresponde a la inspección seleccionada.");
    }
    const { data, error } = await item.client.functions.invoke(MEDIA_FUNCTION, {
      body: { record_sync_id: item.record.record_sync_id, expected_key: key }
    });
    if (error) throw new Error(`No fue posible autorizar las fotografías. ${await readFunctionError(error)}`);
    if (!data || data.ok !== true || data.code !== "PHOTO_URLS_CREATED" || data.identity_key !== key ||
        !Array.isArray(data.photos) || data.photos.length !== item.photo_manifest.length) {
      throw new Error(`Supabase no autorizó todas las fotografías: ${data?.code || "MEDIA_READ_FAILED"}.`);
    }
    const verified = [];
    for (const photo of data.photos) {
      if (!photo?.media_id || typeof photo.signed_url !== "string" || !/^https:\/\//i.test(photo.signed_url)) throw new Error("Supabase devolvió una referencia fotográfica incompleta.");
      const signedOrigin = new URL(photo.signed_url).origin;
      const trustedOrigin = new URL(item.client.supabaseUrl).origin;
      if (signedOrigin !== trustedOrigin) throw new Error("La URL temporal de fotografía no pertenece al proyecto Supabase autenticado.");
      const expected = item.photo_manifest.find((m) => String(m.media_id) === String(photo.media_id));
      if (!expected || String(expected.hash_sha256).toLowerCase() !== String(photo.hash_sha256).toLowerCase()) throw new Error(`La fotografía ${photo.media_id} no coincide con el manifiesto.`);
      const response = await fetch(photo.signed_url, { cache: "no-store" });
      if (!response.ok) throw new Error(`No se pudo leer la fotografía ${photo.media_id} (HTTP ${response.status}).`);
      const blob = await response.blob();
      if (blob.size !== Number(photo.size_bytes)) throw new Error(`Tamaño incorrecto en la fotografía ${photo.media_id}.`);
      const mime = String(photo.mime_type || blob.type || "image/jpeg").toLowerCase();
      const normalizedBlob = blob.type.toLowerCase() === mime ? blob : new Blob([blob], { type: mime });
      const hash = await sha256LegacyDataUrl(normalizedBlob);
      if (hash.toLowerCase() !== String(photo.hash_sha256).toLowerCase()) throw new Error(`SHA-256 incorrecto en la fotografía ${photo.media_id}.`);
      const url = URL.createObjectURL(normalizedBlob);
      photoUrls.push(url);
      verified.push({ url, id: String(photo.media_id), finding: String(photo.finding_number || expected.finding_number || ""), hash });
    }
    if (verified.length !== item.photo_manifest.length) throw new Error("La cantidad de fotografías verificadas no coincide con el manifiesto.");
    if (!node) return;
    node.replaceChildren();
    const heading = document.createElement("p");
    heading.textContent = `${verified.length} fotografía(s) descargadas en memoria y verificadas. No se guardaron en IndexedDB ni en localStorage.`;
    node.appendChild(heading);
    const grid = document.createElement("div");
    grid.style.cssText = "display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:8px";
    verified.forEach((photo, index) => {
      const figure = document.createElement("figure"); figure.style.cssText = "margin:0;padding:6px;border:1px solid #cbd5e1;border-radius:7px";
      const img = document.createElement("img"); img.src = photo.url; img.alt = `Fotografía ${index + 1}`; img.loading = "lazy"; img.style.cssText = "width:100%;height:115px;object-fit:contain;background:#f1f5f9";
      const caption = document.createElement("figcaption"); caption.style.cssText = "font-size:10px;overflow-wrap:anywhere";
      caption.textContent = `Foto ${index + 1}${photo.finding ? ` · Hallazgo ${photo.finding}` : ""}\nSHA-256 verificado`;
      figure.append(img, caption); grid.appendChild(figure);
    });
    node.appendChild(grid);
  }
  function run(button, task) {
    if (busy) return;
    busy = true; button.disabled = true;
    Promise.resolve().then(task).catch((error) => {
      releasePhotoUrls();
      status(`VISOR REMOTO: ${error.message || error}`, true);
      setText($("camSyncRemotePhotoResultsV1"), `No se completó la consulta: ${error.message || error}. No se modificó información.`);
    }).finally(() => { busy = false; button.disabled = false; });
  }
  function initialize() {
    const preview = $("camSyncPreviewRemoteV1");
    const photos = $("camSyncRemotePhotosV1");
    const select = $("camSyncRemoteInspectionV1");
    if (!preview || !photos) return;
    if (select) select.addEventListener("change", () => { selectedPackage = null; releasePhotoUrls(); setText($("camSyncRemotePhotoResultsV1"), "Selección modificada. Consulta primero la ficha remota para cargar sus fotografías."); });
    preview.addEventListener("click", () => run(preview, openRemoteInspection));
    photos.addEventListener("click", () => run(photos, showRemotePhotos));
    window.addEventListener("pagehide", releasePhotoUrls);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initialize, { once: true });
  else initialize();
  window.TECCHNEXRemoteViewerV1 = Object.freeze({
    version: "1.3.0",
    readOnly: true,
    capabilities: Object.freeze(["remote-paged-read", "in-memory-photo-preview", "sha256-legacy-data-url-contract", "authorization-rate-limit-backoff"])
  });
})();
