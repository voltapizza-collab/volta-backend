# Carrito y retorno de pago por negocio

Implementación local del 11 de diciembre de 2026. Tareas SAS-03 y PAG-03 del plan de navegabilidad. Pendiente de publicación; no se han realizado pagos reales ni migraciones.

## Comportamiento

- StorePage crea una sesión de interfaz por partnerSlug/storeSlug. Al cambiar de contexto se desmontan el carrito, contacto, modales y resultados anteriores; se carga el borrador de destino antes de persistirlo. Se conservan las claves actuales de localStorage.
- PartnerOrderPage reinicia el formulario al cambiar de partner. Una resolución de reparto anterior no puede redirigir ni guardar una selección tras abandonar esa pantalla.
- La selección persistida de entrega exige coincidencia de ambos slugs. El snapshot nuevo de cambio de modalidad incluye sourcePartnerSlug. Se conserva el traslado explícito de carrito entre sucursales del mismo negocio, con las validaciones de checkout existentes.
- Una respuesta tardía de disponibilidad no inicia un checkout tras abandonar el contexto. Una sesión creada antes de salir puede existir en el servidor, pero su respuesta no redirige desde la nueva tienda. No se cancela automáticamente un pedido ya creado en el servidor.
- Un retorno con payment=success sin session_id conserva el carrito y muestra un resultado no confirmado. El código de pedido de la URL no se considera prueba de pago.
- La confirmación válida exige ok=true, status=PAID, orderCode y coincidencia de partnerId/storeId. Solo entonces se muestra éxito, se guarda el recibo y se elimina el borrador de esa tienda. Un error o cancelación tampoco muestra una cabecera de éxito con el carrito vacío.

## Contrato de confirmación

El storefront envía sessionId, partnerId y storeId a POST /api/checkout/session/confirm. El backend comprueba la pertenencia usando los campos de Sale dentro de la transacción, antes de actualizar o de devolver una venta ya pagada. Rechaza contexto parcial/inválido con 400 y contexto ajeno con 409 (payment_context_mismatch).

La respuesta de pago de pedido incorpora partnerId y storeId del registro de venta. Un checkout de Boost no confirma un pedido del storefront. Las llamadas anteriores sin contexto y el webhook conservan su compatibilidad: la referencia de Stripe sigue siendo la necesaria para consultar el pago y permanece la transición idempotente.

## Verificación

- StorePage.context.test.jsx: cambio A/B/A, borrador existente o vacío, sucursales, contacto, StrictMode, estado de entrega sin ámbito, snapshot ajeno, retorno sin sesión, respuesta incompleta/ajena, éxito, errores, cancelación, carrito vacío y peticiones tardías.
- PartnerOrderPage.selection.test.jsx: dirección y respuesta tardía aisladas al cambiar de partner, además de la selección existente.
- Suites existentes de pago, horario, modalidad, disponibilidad y reparto del storefront.
- checkoutPaymentConfirmation.test.js: contexto ajeno e inválido sin escrituras, confirmación válida, respuesta con identidad, compatibilidad e idempotencia.
- stripeCheckout.test.js, checkoutAvailability.test.js y backofficeNotifications.test.js.
- Compilación de producción del storefront y git diff --check.

Pruebas automatizadas: 90 del storefront y 40 del backend aprobadas; compilación de producción correcta.

Revisión en navegador del 11 de diciembre: componentes reales con React Router y endpoint real de confirmación, datos locales de dos pizzerías y dobles de Stripe/base de datos sin escrituras. Verificados A → B → A sin recarga, contacto y dirección separados, dos pestañas, retorno sin sesión, pago pendiente, sesión ajena, cancelación, confirmación válida y retorno sin sesión con carrito vacío. Tras confirmar A, B mantiene su carrito al recargar la segunda pestaña. La entrada de pruebas no forma parte del código publicado.

No se ha realizado un cargo real ni una certificación de todas las rutas del SaaS. El resultado de pago válido se comprobó con datos de prueba, sin enviar pedidos a cocina.

## Publicación coordinada

1. Publicar primero backend: devuelve los identificadores y acepta clientes anteriores.
2. Publicar storefront. Si se publica antes, la respuesta del backend antiguo no se considera confirmación suficiente y se conserva el carrito.
3. Verificar cambios de negocio, cancelación, retorno incompleto y pago confirmado en el entorno de pruebas apropiado. No volver a cobrar para verificar un pago existente.
4. Solo tras verificar ambos despliegues, activar storefrontCheckoutContextAnnouncementDraft en el catálogo, con fechas reales. El borrador incluye ES/EN/IT/FR/PT y sigue fuera del feed.

No se añaden campos de configuración, credenciales, tablas ni horarios por duplicado. Se reutilizan Partner, Store, Sale y las políticas existentes. No se han publicado estos cambios.
