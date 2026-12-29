# HOR-01 · Cambiar la hora desde el carrito · 19 de diciembre de 2026

Se activa la revisión 1 de `storefrontScheduleEditAnnouncementDraft` en los cinco idiomas tras verificar backend `1e7783f` y storefront `79b4aa5`. En Chrome, las tres sucursales que admitían pedidos ofrecieron sus propias franjas de recogida y reparto. Volver al carrito y cerrar con la X conservaron la hora anterior. Al confirmar y recargar se mantuvieron la hora nueva y el producto. Las cinco sucursales con recepción cerrada o sin horarios conservaron sus restricciones. Se compararon las configuraciones de los 11 negocios y los horarios de sus 12 sucursales, sin cambios. Las pruebas utilizaron carritos locales sin crear pedidos ni pagos.

# CAR-05 · Completar el mínimo en el carrito · 19 de diciembre de 2026

Se activa la revisión 1 de `storefrontCartMinimumAnnouncementDraft` en los cinco idiomas tras verificar backend `1579ab6` y storefront `460c453`. En Chrome móvil, Plaza Diario ofreció dos productos de su carta para completar el mínimo en recogida y reparto. Volver conservó el carrito, confirmar desbloqueó el siguiente paso y eliminar el producto volvió a aplicar el mínimo. Dos sucursales sin mínimo y cinco con pedidos cerrados o sin horarios mantuvieron sus condiciones. Los 11 negocios conservaron la configuración consultada. Sin pedidos ni pagos.

# ENT-07 · Corregir el reparto desde el carrito · 18 de diciembre de 2026

Activamos la revisión 1 de `storefrontDeliveryReviewAnnouncementDraft` en los cinco idiomas tras verificar backend `5c9c260` y storefront `9f56da9`. En Chrome móvil se interceptó el inicio del pago para simular el aviso. La consulta de cobertura fue real. Las tres tiendas operativas conservaron el carrito al corregir la dirección, cancelar o cambiar a recogida. Se conservaron las dos franjas programadas. Otras cinco tiendas mantuvieron sus restricciones y los 11 negocios conservaron la configuración consultada. Sin pedidos ni pagos.

# RUT-01 y RUT-02 · Cobertura por carretera · 2026-12-18

Activamos la revisión 1 de `storefrontDrivingRoutesAnnouncementDraft` tras verificar el backend `08270fd`. En Chrome móvil, Plaza Diario aceptó una dirección a 1,22 km con una tarifa de 2,50 € y rechazó una a 101,86 km. Magic Pizza y Parrillas Ssergio conservaron el reparto de tarifa fija sin radio. Las configuraciones públicas de los 11 negocios no cambiaron. El validador de pago se probó en local con las distancias obtenidas en producción, sin pedidos ni pagos. Si la tienda limita el radio y la ruta no se puede verificar, se bloquea el reparto y el cliente conserva el carrito.

# ENT-05B · Dirección escrita a mano · Publicada el 18 de diciembre de 2026

Se activa la revisión 1 de `storefrontAddressSuggestionAnnouncementDraft` en ES, EN, IT, FR y PT tras publicar el backend `b55fdc2` y el storefront `bb8ac23`. En Chrome móvil, el navegador localizó el texto de dos direcciones sin seleccionar el autocompletado. Plaza Diario admitió Ourense con 2,50 € de envío y rechazó Vigo con la estimación de distancia existente. Magic Pizza y Parrillas Ssergio permitieron texto directo conforme a su tarifa fija sin radio. Otras cinco sucursales conservaron las restricciones de servicio. Los 11 negocios revisados mantuvieron su configuración pública. Sin pedidos ni pagos. La comprobación de rutas por carretera sigue pendiente de la credencial central del servidor.

# ENT-06 · Recogida y reparto · Publicada el 18 de diciembre de 2026

Se activa la revisión 1 de `storefrontServiceModesAnnouncementDraft` en ES, EN, IT, FR y PT tras publicar el backend `39e27a0` y el storefront `a8fe8e1`. En Chrome móvil se comprobó la elección desde la entrada y el cambio en ambos sentidos en las tres sucursales que admitían pedidos programados. Se usaron coordenadas públicas y la validación de cobertura de producción. Cuatro sucursales con recepción cerrada y una sin horarios mantuvieron sus restricciones. Sin pedidos ni pagos.

# PAG-04 · Cambio de método tras volver de Stripe · Publicada el 18 de diciembre de 2026

Se activa la revisión 1 de `storefrontPaymentSwitchAnnouncementDraft` en ES, EN, IT, FR y PT tras publicar el backend `831d666` y luego el storefront `1f84392`. Se verificaron 16 escenarios en Chrome móvil con las cartas y políticas publicadas de ocho sucursales y respuestas de pago simuladas. Tres admitían pedidos programados y dos de ellas ofrecían efectivo. El cambio conserva el carrito y espera a que se confirme el cierre anterior. No se hicieron pedidos ni pagos.

# Recuperación de pago en el storefront · Publicada el 14 de diciembre de 2026

Se activa la revisión 1 de `storefrontPaymentRecoveryAnnouncementDraft` en ES, EN, IT, FR y PT tras publicar el backend `299d12d` y `9c3e335`, seguido del storefront `b30ea3a`. Se verificaron la migración y el acceso de invitados con claves sintéticas en las ocho sucursales. Las pruebas móviles del código publicado usaron respuestas de pago simuladas. Tres sucursales admitieron retomar el pago y cinco mantuvieron las restricciones de servicio. No se hicieron pedidos ni pagos.

# MET-02 · Estudios de compra · Publicada el 14 de diciembre de 2026

Se activa la revisión 1 de `storefrontStudyAnnouncementDraft` en ES/EN/IT/FR/PT tras publicar backend `dac581e` y storefront `88316cc`. Se verificó el control de Global Manager desde localhost con la API de producción, sin activar la medición. El aviso y la exclusión se probaron en local y se comprobó su inclusión en el paquete publicado. Las cartas de MyCrushPizza y Magic Pizza conservaron sus condiciones. Los 11 negocios consultados mantuvieron su configuración.

# MET-01 · Retornos a la carta · Publicada el 13 de diciembre de 2026

Se activa la revisión 1 de `storefrontMenuReturnAnnouncementDraft` en ES/EN/IT/FR/PT tras publicar backend `56e9266` y storefront `8547c8e`. Se verificaron los retornos desde producto, carrito y contacto en MyCrushPizza y Magic Pizza. Las pruebas sin consentimiento no generaron señales. Se interceptaron las escrituras y se comprobó el cálculo de las salidas en local. La corrección solo afecta a las nuevas interacciones.

# INI-02 · Publicada el 13 de diciembre de 2026

Se activa la revisión 1 de `storefrontServiceCloseAnnouncementDraft` en ES/EN/IT/FR/PT tras publicar backend `009af8e` y storefront `ff9b93d`. La disponibilidad de las 12 tiendas coincidió con sus horarios y estados de recepción. En MyCrushPizza y Magic Pizza se comprobó en vivo la opción de programar fuera de horario. Se simuló en el navegador el cierre de cada turno con sus franjas reales. El carrito pasó a programación y conservó el total en ambas tiendas. No se hicieron pedidos ni pagos.

# MET-01 · Publicada el 12 de diciembre de 2026

Se activa la revisión 1 de `storefrontFunnelAnnouncementDraft` en ES/EN/IT/FR/PT tras publicar backend `afcf384` y storefront `d05c8ac`. Verificados el panel de Pedidos y sus filtros con la cuenta de demostración. En MyCrushPizza y Magic Pizza se comprobaron cuatro recorridos hasta la revisión en efectivo. Se interceptaron las señales de prueba en el navegador para mantener limpias las métricas. Los 26 campos públicos de los 11 negocios permanecen iguales.

# CON-02 · Publicada el 12 de diciembre de 2026

Se activa `storefrontLanguageAnnouncementDraft` en ES/EN/IT/FR/PT tras publicar backend `9ca9d25` y storefront `adc7e21`. En MyCrushPizza y Magic Pizza se comprobaron diez recorridos hasta la revisión en efectivo, sin confirmar pedidos ni iniciar pagos. El selector muestra Volta como gestor. Los 26 campos públicos de los 11 negocios permanecen iguales. Véase `volta-storefront/docs/storefront-contact-internationalization.md`.

# ENT-05 · Publicada el 12 de diciembre de 2026

Se activa `storefrontAddressSelectionAnnouncementDraft` en ES/EN/IT/FR/PT después de publicar backend `cc840eb` y storefront `510ec04`. Se verificó la selección con Enter en MyCrushPizza y Magic Pizza, con confirmación por teclado y por botón. Pasaron 19 comprobaciones de cobertura en ocho sucursales. Los 24 campos de configuración pública de 11 negocios permanecen iguales. La geocodificación de texto manual con distancia sigue pendiente de credencial del servidor. Véase `volta-storefront/docs/storefront-address-selection.md`.

# ENT-04 — publicada el 12 de diciembre de 2026

Se activa `storefrontOptionalAddressAnnouncementDraft` en ES/EN/IT/FR/PT tras publicar backend `f4eebff` y storefront `a5a6a6c`. En producción MyCrushPizza permitió llegar al carrito sin complemento y mantuvo la tarifa y el radio. Magic Pizza admitió la dirección de Vigo con y sin complemento. Sin cambios en la configuración pública de los 11 negocios, pedidos ni pagos. La selección de sugerencias con Enter requiere revisión independiente. Véase `volta-storefront/docs/storefront-optional-address.md`.

# CFG-01 — publicada el 11 de diciembre de 2026

`storefrontEntranceBrandingAnnouncementDraft` se activa en ES/EN/IT/FR/PT tras publicar primero backend `1503d9f` (Railway `47b15da6-1b8e-4b31-a092-612d17f285c7`, SUCCESS) y después storefront `49f2af6` (`4cc0683e-b210-4e8b-9314-e6c0820fc944`, SUCCESS). Explica que la entrada usa los colores y la fuente ya configurados para la pizzería, además del nombre y logo, sin duplicar datos ni crear otra personalización.

No requiere cambios funcionales de backend: la API ya devuelve los campos de marca. Se reutilizan el generador de tema, valores predeterminados, opciones de fuente y ajustes de contraste del frontend. 41 pruebas frontend, 12 del catálogo y compilación correctas. Comprobadas las 11 entradas en navegador de producción: variables de marca, fondo y botón calculados y fuente coinciden con la configuración resuelta. MyCrushPizza usa primario `#3B008B`, superficie blanca y moderno. Nueve negocios sin personalización usan los valores existentes por defecto. Volta Pizza Demo conserva `Inter`, valor histórico no admitido por las opciones actuales: se aplica el mismo fallback moderno que en su carta. Georgia/Trebuchet se verificaron localmente; no se cambiaron fuentes para probarlas en producción.

Comparación de 24 campos de configuración pública en los 11 negocios, incluidas tiendas y horarios: sin cambios. Revisadas entradas a 320 px sin desbordamiento horizontal y capturas de dos paletas reales. Producción sirve `main.1fcf9868.js` y `main.a514e614.css`. Sin pedidos, pagos, migraciones o datos duplicados. Detalles: `volta-storefront/docs/storefront-entrance-branding.md`.

# ENT-03 — publicada el 11 de diciembre de 2026

`storefrontMissingHoursAnnouncementDraft` se activa en ES/EN/IT/FR/PT después de publicar primero backend `df3b669` (Railway `93b7dd99-1985-4ab6-b2ba-19a9872b0d84`, SUCCESS) y después storefront `c4b11ca` (`fc0d0b3c-aa50-42be-a0e1-582f4338bb99`, SUCCESS). Explica que una tienda sin horarios válidos conserva la carta visible, pero no admite pedidos inmediatos ni programados; se resuelve guardando franjas en el editor «Horarios» existente. No crea configuración ni abre la recepción automáticamente.

La política fue aprobada por el usuario. 66 pruebas backend y 29 frontend aprobadas; compilación y navegador local correctos. API de las 12 sucursales comprobada: las seis sin horarios no admiten pedidos ni ofrecen franjas; cierres manuales e inactividad conservados. Demo Central devuelve `hours_missing`; cuatro solicitudes no comprables (tarjeta/efectivo, inmediatas/con fecha antigua) devuelven 409 antes de crear pedidos. Configuración pública de 11 negocios y horarios/estados de 12 sucursales comparados sin cambios.

En navegador de producción, tras autorización expresa para aceptar términos, Demo permite consultar la carta y conservar un producto de 13,89 EUR, pero bloquea pago y programación. Revisado a 320 px y retirado el único producto de prueba. MyCrushPizza conserva Anchoas Lovers, 10,99 EUR, recogida en Plaza Diario y programación a las 14:30; franjas válidas y pago habilitado sin pulsarlo. No solicitó aceptar términos de nuevo. Sin pedidos ni cobros. Producción sirve `main.3912462c.js` y `main.28e5b2ef.css`. Detalles: `volta-storefront/docs/storefront-missing-hours.md`.

# PAG-02 — publicada el 11 de diciembre de 2026

`storefrontPaymentIdentityAnnouncementDraft` se activa en ES/EN/IT/FR/PT después de publicar primero backend `1ff3935` (Railway `9db7445b-9183-4960-9984-fd6131648a08`, SUCCESS) y después storefront `58384a2` (`73d10be3-64b9-4ed2-8688-f6b6759c5db6`, SUCCESS). El usuario confirma que Volta cobra y después liquida al restaurante. Las nuevas sesiones usan `Partner.name` para el pedido y explican el cobro centralizado; no se cambian cuenta, destinatario, importe, moneda ni descriptor bancario. El storefront recibe la identidad común de Volta mediante la respuesta pública del partner, reutilizando los datos del contrato de adhesión en `services/platformIdentity.js`. Sustituye la identificación fija de MyCrushPizza en los términos y actualiza su versión de aceptación.

Verificadas las pantallas alojadas de Stripe para MyCrushPizza (9,99 EUR) y Volta Pizza Demo (13,90 EUR): nombre propio, sucursal e indicación «Cobro gestionado por Volta Pizza». Solo había clave live; se crearon dos sesiones temporales mediante el mismo servicio de checkout publicado, con configuración pública y referencias negativas sintéticas que no corresponden a pedidos. Sin datos personales ni medios de pago. Ambas sesiones se caducaron y quedaron unpaid; cero pedidos en Volta y cero cobros. El regreso de Demo apunta a su propia tienda. No se verificó un pago exitoso real.

Términos publicados comprobados en ambas marcas sin aceptarlos. Los 24 campos de configuración comparados, incluidas tiendas y horarios, siguen iguales en los 11 negocios. Producción sirve `main.a8ddeb39.js` y `main.28e5b2ef.css`. 62 pruebas backend y 57 frontend previas aprobadas; 12 del catálogo al activar la nota. Alcance: `volta-storefront/docs/storefront-payment-identity.md`.

# PRO-01 — publicada el 11 de diciembre de 2026

Se activa `storefrontProductNavigationAnnouncementDraft` en ES/EN/IT/FR/PT después de publicar backend `62799e4` (Railway `b57539ce-e7fd-4b0c-89df-fd8d658144b0`, SUCCESS) y storefront `d454f74` (Railway `0033d841-4ad6-4043-852e-7ddf4cde88e3`, SUCCESS). La revisión de producción detectó que el aviso podía quedar fuera de pantalla al desplazar la carta: corregido en storefront `3bf9184` (Railway `d7c09faf-b15c-49c9-b713-f8afe4647133`, SUCCESS), con confirmación fija y visible a 320 px.

Verificados «Volver al menú» sin modificar el carrito y «Añadir» con una incorporación y confirmación correctas en MyCrushPizza y Volta Pizza Demo. Comprobados también los retornos de mitades y armado personalizado, el bloqueo sin ingredientes/tamaño y el mensaje de categoría pendiente en promociones. Se retiraron únicamente los productos de prueba, conservando el carrito previo. Los 24 campos de configuración pública comparados, incluidas las tiendas y sus horarios, permanecen iguales en los 11 negocios. Sin nuevas configuraciones, migraciones, pedidos ni cobros. Ambas marcas usan EUR; monedas distintas cubiertas localmente. Producción sirve `main.c610eabf.js` y `main.e7602e15.css`.

# Moneda del storefront — publicada el 11 de diciembre de 2026

Se activa `storefrontCurrencyAnnouncementDraft` en ES/EN/IT/FR/PT después de publicar backend `64eb4cd` (Railway `fc1b6427-905a-450a-b9e1-924c45c1d284`, SUCCESS) y luego storefront `833a35e` (Railway `006b8fa4-6b05-4466-9f0d-4807b79ef304`, SUCCESS). Producción sirve `main.8427e4c7.js`.

Consulta de solo lectura de los 11 negocios: todos tienen EUR y la API pública coincide. Comprobados carta, producto, minicart, «Ver pedido», subtotal y total en MyCrushPizza, Volta Pizza Demo, pizza luigi, magic pizza y Parrillas Ssergio. Los negocios restantes no tienen productos o sus tiendas están inactivas. USD/GBP se verificaron localmente, no cambiando monedas en producción. Los carritos añadidos para las pruebas se retiraron; se conservó el carrito previo de MyCrushPizza. Sin pedidos, cobros, migraciones ni configuraciones nuevas. Doce pruebas del catálogo aprobadas al activar la nota.

# Navegabilidad del storefront — publicada el 11 de diciembre de 2026

Se activa `storefrontNavigationAnnouncementDraft` en ES/EN/IT/FR/PT tras publicar primero backend `f64011c` (Railway `67721a2e-56eb-4c6c-9450-d98ef56c1fc4`, SUCCESS) y después storefront `2dcfa68` (Railway `23724cb5-2741-4b34-bc8f-492198c01198`, SUCCESS). La nota explica disponibilidad temprana, destino y hora visibles y «Ver pedido» con cantidad y total fijos.

Producción sirve `main.113a7906.js`. Verificado en navegador: Plaza Diario fuera de horario ofrece programación a las 14:30 Europe/Madrid; vigoCity muestra recepción cerrada. La carta conserva destino y hora elegida, «Ver pedido» abre el carrito de Anchoas Lovers de 10,99 EUR, y cambiar modalidad y volver conserva producto y total. Comprobados móvil de 320 px y vista de escritorio. No se crearon pedidos ni se hicieron pagos.

Comparación antes/después de la configuración pública de MyCrushPizza: sin cambios en marca, moneda, botones, políticas de pago/reparto/mínimo ni configuración y horarios de sus dos sucursales. No hay migraciones ni campos nuevos. La prueba en producción abarca estas sucursales; el aislamiento entre marcas y monedas distintas se validó con fixtures locales. Continúa pendiente la normalización de etiquetas EUR antiguas fuera del nuevo botón.

# Optimización POS — 28 de octubre de 2026

Se activa `posPerformanceAnnouncementDraft` en ES/EN/IT/FR/PT tras verificar backend `f0114af` y storefront `6eaff22` en producción, aplicar `20261028160000_pos_effect_outbox` y publicar/asignar la APK 0.3.26/código 29 a los tres POS autorizados. Explica avisos de festivos con tres días de antelación, previsión meteorológica y mejoras de inventario/actualización. Requiere la nueva versión del POS y no cambia horarios ni cierres.

Historial e inventario HTTP 200; tienda ajena HTTP 403. Cola activada y comprobada con un trabajo sintético sin mensajes. Instalación física pendiente de confirmación: los reportes actuales conservan versiones anteriores. Detalles y límites en [Optimización POS](pos-optimizations.md).

# Inventario de productos en POS — 27 de octubre de 2026

`posProductInventoryAnnouncementDraft` explica la búsqueda conjunta de ingredientes y productos, los interruptores independientes por tienda y el mantenimiento del bloqueo por ingredientes agotados. Incluye ES/EN/IT/FR/PT y avisa de que requiere la nueva versión del POS.

Backend funcional `1c42077`, despliegue `9432b9f1-c386-41a3-bad1-85d2847fa606` SUCCESS. Verificación real mediante una sesión POS temporal, revocada al terminar: lectura HTTP 200 de 52 productos (6 sin ingredientes), otra tienda HTTP 403 y cero cambios de disponibilidad. APK 0.3.25/código 28 publicada y asignada a los tres terminales autorizados por petición expresa de Luigi. SHA-256 `b6db6b2e3d9b799f90a362f41a3ece4597292dc16c5fd6e7e418cd0b3333537f`. Los reportes al asignar seguían en versiones anteriores; no se afirma instalación física.

Validación: 36 pruebas de backend de inventario/acceso/checkout, 10 de avisos y 19 de interfaz POS; compilaciones web y Android correctas, firma contrastada con 0.3.24. No necesita migraciones. El POS web corresponde al commit `1bc200b`.

# Paquetes de comida — publicados el 24 de octubre de 2026

Corrección del formulario de demostración en la web pública: storefront `7cf5b05`, Railway `43d85b6d-9319-4d70-8cd4-2af64025d81d`, SUCCESS. El campo dice «Nombre del restaurante» y tanto la introducción como la confirmación en pantalla usan «restaurante». Verificado en navegador y con las cinco pruebas de la landing. Se amplía el detalle de la nota existente en cinco idiomas, conservando identificador y revisión; no requiere una nueva lectura. El envío conserva su contrato de API.

`foodPackagesAnnouncementDraft` se incorpora al feed en ES/EN/IT/FR/PT tras verificar backend `0247e01` (Railway `21d8d204-610c-4899-801a-de8fcc4fd8e9`) y storefront `10e712c` (`2142e370-8bb4-4fb7-a953-71264c4a53a7`), ambos SUCCESS. La migración está aplicada y los seis paquetes tienen categorías y están activos. La carta de MyCrushPizza conserva sus 46 productos, tamaños y precios. Las asignaciones de los 10 negocios existentes permanecen sin paquetes. Véase [alcance y publicación](food-packages-rollout.md).

# Confirmación de modalidad en checkout — publicada el 20 de octubre de 2026

`checkoutModeConfirmationAnnouncementDraft` se activa en ES/EN/IT/FR/PT tras comprobar los despliegues SUCCESS del storefront `a3f2b0d` (Railway `e7c146c4-6cb5-4174-82c6-cde0c288efb7`) y backend `221944c` (`754b7d67-8e57-4667-b0be-45b8138cedab`). El cambio reutiliza el editor existente y conserva el carrito al volver; el servidor mantiene las validaciones de disponibilidad, precios, promociones, cupones y mínimo antes de crear el pedido.

Validación: 72 pruebas del backend, 28 de React/SEO (incluidas 12 de modalidad) y 4 de publicación/medios superadas. Railway compiló el storefront correctamente. Producción sirve `main.06e372f2.js`, que contiene la confirmación de modalidad y apunta a la API de producción; `/health` devuelve `ok: true` y la tienda pública responde 200. No se creó ni pagó ningún pedido en producción; el recorrido completo de cambio de modalidad se verificó con las pruebas automatizadas.

El mismo despliegue publica los botones comerciales y `/recursos`: navegación y apertura de Google Calendar comprobadas en navegador, biblioteca HTTP 200 con canonical y borrador de la primera clase HTTP 404/noindex. El manifiesto permanece vacío hasta recibir materiales reales. Esto actualiza el estado local previo registrado en `volta-storefront/docs/resources.md`.

# Salsas y cobertura de queso — 17 de octubre de 2026

Se activa `pizzaSauceLayersAnnouncementDraft` en ES/EN/IT/FR/PT tras verificar el storefront `a4d4360`, despliegue Railway `019c97fc-54ec-4c32-87f8-713517cd763b` en SUCCESS. La tienda responde HTTP 200 y sirve `main.8b8c99c5.js` junto al constructor `633.409e898d.chunk.js`, con las capas de salsas y la cobertura del queso. Fecha de comprobación: 2026-10-17T09:12:24.992Z. Quince pruebas del constructor y diez de avisos superadas; compilación de producción correcta. La corrección es visual y no requiere migraciones ni actualización de la APK.

# Cabecera compacta de cupones — 14 de octubre de 2026

`compactCouponGalleryAnnouncementDraft` se activa en ES/EN/IT/FR/PT tras verificar el storefront `7880a0f`, despliegue Railway `7efa4239-b4b0-490a-b9a7-0770a03b2d9f` en SUCCESS y respuesta HTTP 200. La cabecera conserva el nombre del negocio y elimina el logo: a 375 px de ancho pasa de 228,83 a 112,83 px antes de seleccionar zona, recuperando 116 px verticales. Compilación local y de producción correctas; nueve pruebas de la galería y diez de avisos superadas.

# Landing publicada — 9 de octubre de 2026

Publicación autorizada expresamente tras los commits. Storefront `c01f9db`, despliegue Railway `b602c4fc-40cd-4c3b-908c-391132f7a3c9`, SUCCESS; backend funcional `9cc937f`, despliegue `be7788cd-6055-4232-809a-2aa427011c37`, SUCCESS. Web y API responden HTTP 200; la demo rechaza un formulario vacío con `invalid_demo_request` sin guardar ni enviar. Migración QR ya aplicada, arranque sin migraciones pendientes.

Se activa `landingProductHeroAnnouncementDraft` en ES/EN/IT/FR/PT después de comprobar portada y footer «THE PIZZA SALE ENGINE» en producción. Los otros borradores no se activan por esta publicación. La documentación histórica de revisión local inferior se conserva como registro.

La autorización publica los importes de la landing solicitados por Luigi (250 €, 46 €/mes y 20 €/mes). Se mantiene documentada su diferencia con el catálogo de contratación actual (250 €, cuotas de aprox. 41,67 € y renting a 12 meses de aprox. 21,99 €). No se han modificado tarifas, contratos ni expedientes. No se ha afirmado inclusión de software, enviado SMS/correos ni realizado pagos reales durante la verificación.

# Hero con producto real — borrador local del 9 de octubre de 2026

`landingProductHeroAnnouncementDraft` incluye ES/EN/IT/FR/PT y permanece fuera del feed. El usuario pide revisión local y prohíbe desplegar sin autorización expresa. El borrador también cubre las tarjetas de incorporación, el footer y la pizza animada de los ajustes finales. Antes de publicar deben conciliarse los importes solicitados para la maqueta (46 €/mes y 20 €/mes) con el catálogo comercial vigente (aprox. 41,67 €/mes y 21,99 €/mes). Publicar la nota solo cuando la portada esté desplegada con autorización.

# Confirmación SMS del QR — 9 de octubre de 2026

`qr-sms-confirmation-2026-10` explica la confirmación legible y la distinción entre envío en curso y solicitud anterior. Incluye ES/EN/IT/FR/PT; publicar backend después del storefront.

# Cupones compactos y SMS único — 9 de octubre de 2026

`qrSingleSmsAnnouncement` incluye ES/EN/IT/FR/PT. Publicar con el backend después del storefront final: códigos nuevos de 16 caracteres, cierre del modal y un único intento SMS por teléfono/campaña. Los cupones anteriores conservan su validez.

# Resultados y altas de clientes en Tokens QR — 9 de octubre de 2026

`qrCustomerMetricsAnnouncement` incluye ES/EN/IT/FR/PT. Publicar el backend que activa esta nota después de verificar el storefront de resultados: escaneos/visitas, altas nuevas reales y detalle de clientes existentes, SMS y usos. La ficha de cliente se conserva aunque falle el SMS; los reenvíos no cuentan como altas nuevas. [Alcance y pruebas](qr-delivery-claims-2026-10-09.md).

# Tokens QR con envío gratis — borrador local del 9 de octubre de 2026

`qrDeliveryClaimAnnouncementDraft` incluye ES/EN/IT/FR/PT y queda fuera del feed. Activarlo tras aplicar la migración de reclamaciones QR, publicar juntos backend y storefront y verificar el SMS en el entorno correspondiente. [Alcance y pruebas](qr-delivery-claims-2026-10-09.md).

# Venta directa y demostraciones — borrador local del 9 de octubre de 2026

`directSalesPositioningAnnouncementDraft` incluye ES/EN/IT/FR/PT y permanece fuera del feed. Publicar después de desplegar juntos la portada, la entrada pública de demos, su seguimiento en Global Manager y la invitación expresa al alta. No implica cambios en contratos, precios de equipo ni liquidaciones de expedientes anteriores.

# Diseño del correo, referencia de contrato y tarjeta — publicado el 7 de octubre de 2026

`onboarding-presentation-card-2026-10` se activa tras verificar backend `911f28b`, storefront `4e11882` y el reemplazo real de un checkout pendiente por tarjeta sin Link, sin cobrar. Incluye colores por método, botón de fase 2 y referencia de contrato, en ES/EN/IT/FR/PT. [Comprobaciones](onboarding-presentation-card.md).

# Correo sencillo y renting — publicados el 7 de octubre de 2026

`onboarding-simple-email-2026-10` y la revisión 3 de `onboarding-commercial-2026-10` se publican después de verificar backend `e750344`, storefront `fc15c74` y tarifa de producción revisión 5. Tres botones en el correo; nuevos planes hasta 12 cuotas al 1 % mensual sobre saldo, con primera cuota después de firmar y antes de activar. Las solicitudes anteriores conservan condiciones. Traducciones ES/EN/IT/FR/PT. [Verificación](onboarding-phase2-simple-email.md).

# Lista de tiendas simplificada — publicada el 6 de octubre de 2026

`store-list-simple-2026-10` está activa en ES/EN/IT/FR/PT tras confirmar el storefront `87b8b0a` y su paquete público. La consulta del partner y de sus tiendas responde correctamente con su cuenta. [Alcance, pruebas y límite de revisión visual](store-list-simple.md).

# Acceso sencillo — publicación del 6 de octubre de 2026

La revisión 2 de `business-access-2026-10` está disponible tras verificar backend `45a4f61` y storefront `d9ad0b8` en producción. Acceso inicial MyCrushPizza, restauración a 90 días y aislamiento entre negocios comprobados; la sesión de prueba se revocó. Cambio voluntario y recuperación con contraseñas cortas cubiertos por pruebas locales. [Detalles](backoffice-simple-access.md).

# Avisos del backoffice

## Renting con plazo elegido — publicación del 6 de octubre de 2026

La revisión 2 de `onboarding-commercial-2026-10` sustituye el aviso anterior tras verificar backend `88de3b8`, storefront `2c7703d` y tarifa `CUSTOMER_TERM` (revisión 4) en producción. Explica la elección de hasta 36 mensualidades, cuota y total visibles, conservación del plazo en contrato y pago inicial y transmisión final. Traducciones ES/EN/IT/FR/PT. [Comprobaciones y límites](onboarding-rental-terms.md).

## Firma antes del pago — publicación del 6 de octubre de 2026

La revisión 2 de `onboarding-payment-signature-2026-10` sustituye el recorrido anterior: revisión administrativa, correo enviado por Volta, firma, pago confirmado y alta automática con bienvenida y QR. Backend y storefront del recorrido ya están verificados en producción; esta entrega actualiza el catálogo de avisos. Se corrigen también los textos de los tres correos y de tarifas. Las pruebas de recepción externa, cobro y POS siguen pendientes. [Detalles y comprobaciones](onboarding-sign-before-payment.md).

## Oferta simplificada y tarifa SMS vigente — publicado el 5 de octubre de 2026

`onboardingDefaultsAnnouncementDraft` incluye ES/EN/IT/FR/PT y entra en el feed tras verificar ambos servicios y la migración. Explica la configuración común, la tarifa SMS editable, el servicio de uso opcional sin casilla y la información económica durante el onboarding. [Detalle](onboarding-shared-defaults.md).

## Publicación del onboarding — 5 de octubre de 2026

Tras confirmar backend y storefront en producción, se activan en ES/EN/IT/FR/PT las notas de accesos por negocio, recepción de pedidos, elección comercial, oferta/pago/firma y tres correos. Conservan sus identificadores originales; las constantes terminadas en `Draft` se incorporan al feed con fechas de publicación y caducidad. Las secciones históricas de borrador siguientes quedan sustituidas por esta actualización para esas cinco notas. Las pruebas externas de pago/correo y POS quedan a cargo de Luigi; no se anuncia su realización.

## Tres correos de incorporación — borrador local, 5 de octubre de 2026

`onboardingEmailsAnnouncementDraft` contiene ES/EN/IT/FR/PT y permanece fuera del feed. Describe solicitud, oferta y bienvenida, así como el reenvío de bienvenida sin repetir alta ni pago. Publicar tras desplegar el recorrido completo y comprobar el envío externo. Véase [verificación final](onboarding-final-verification.md).

## Pago previo y firma — borrador local, 5 de octubre de 2026

`onboardingClosureAnnouncementDraft` contiene ES/EN/IT/FR/PT y permanece fuera del feed. Publicar únicamente tras desplegar el cierre completo y su migración, configurar el webhook de onboarding y comprobar los pagos en el entorno correspondiente. Describe tarifa y precio por expediente, disponibilidad, renting de 36 meses y pago antes de firma. Véase [el despliegue del punto 4](onboarding-closure-rollout.md).

## Equipo y notificaciones en fase 2 — borrador local, 4 de octubre de 2026

`onboardingCommercialAnnouncementDraft` incluye ES/EN/IT/FR/PT y queda fuera del feed. Añade elección del POS, resumen y guardado parcial. Alquiler y SMS son solicitudes de oferta sin importes aprobados. Publicar junto al cierre completo con pago/firma del punto 4; esta fase bloquea expresamente el contrato antiguo para nuevas elecciones económicas. Ver [detalle de implementación](onboarding-commercial-rollout.md).

## Accesos por negocio — borrador local, 4 de octubre de 2026

`businessAccessAnnouncementDraft` incluye ES/EN/IT/FR/PT y permanece fuera del feed. Publicar solo después del despliegue conjunto de backend y storefront, la migración de sesiones y la comprobación de recuperación de cuentas. Ver [preparación del despliegue](web-access-rollout.md). La nota describe enlaces del negocio y creación de contraseña desde una invitación temporal.

## Preparación de logos — borrador local, octubre de 2026

`logoPreparationAnnouncementDraft` incluye ES/EN/IT/FR/PT y permanece fuera del feed. Publicar tras desplegar backend y storefront y aplicar `20261002090000_add_partner_logo_original`. El backend prepara JPG/PNG/WebP estáticos de hasta 8 MB y 16 megapíxeles: detecta el fondo uniforme conectado al borde, conserva blancos interiores y transparencia existente, recorta márgenes y genera un PNG de hasta 1200 px. También reconoce esquinas blancas coincidentes cuando un dibujo redondeado toca los bordes. Los fondos ambiguos se conservan con estado `needs_review`.

El backoffice muestra una sola imagen y «Subir logo». Seleccionar un archivo llama directamente a `POST /partners/by-id/:partnerId/logo`: prepara y guarda el original y la versión procesada sin comparativas ni confirmaciones. Durante la subida se conserva la imagen actual; al terminar se muestra el resultado y, si no se pudo separar el fondo, un aviso breve. El original se conserva internamente. Los endpoints de preview y process-current se mantienen por compatibilidad, pero no aparecen en la interfaz. Se retira solo la copia preparada anterior y se limpian archivos nuevos si falla el guardado.

Para procesar un logo guardado anteriormente se vuelve a subir su archivo. Reiniciar el servidor no reprocesa las imágenes existentes. No hay migración automática de imágenes ni llamadas a servicios de IA. Quitar el fondo de un cartel no extrae el logotipo del cartel.

## Entrada común de las pizzerías — borrador local, octubre de 2026

`unifiedStoreGateAnnouncementDraft` incluye ES/EN/IT/FR/PT y queda fuera del feed hasta publicar el storefront correspondiente. Todas las rutas de negocio usan el mismo StoreGate con fondo animado y botón «Pedir en línea». El logo solo se muestra cuando se resuelve el negocio, sin una imagen provisional distinta; sin logo o con error de imagen se muestra el nombre. Activar con fechas reales tras verificar la versión publicada.

## Logo del negocio — borrador local, octubre de 2026

`partnerLogoAnnouncementDraft` incluye ES/EN/IT/FR/PT y permanece fuera del feed. Describe el logo cargado en la entrada, inicio del pedido y galería de cupones, la retirada del fondo gris de la carta y la conservación del logo anterior si falla su reemplazo. Añadir al feed con fechas reales solo después de publicar y verificar el storefront y el backend correspondientes.

## Opciones documentadas al buscar ingredientes — borrador local

`ingredientDiscoveryAnnouncementDraft` incluye ES/EN/IT/FR/PT y permanece fuera del feed. Describe las sugerencias acotadas de entrecot y aceitunas verdes del lote 33 en Global Manager. Activarlo con fechas reales solo cuando esté disponible el storefront correspondiente y se haya revisado el destinatario de la nota; no anuncia cambios en la búsqueda del inventario de los negocios. No cambia identificadores ni revisiones de avisos publicados.

## Disponibilidad al crear pedidos — borrador local

`checkoutAvailabilityAnnouncementDraft` incorpora ES/EN/IT/FR/PT y permanece fuera del feed. Activarlo con fechas reales únicamente después de publicar juntos la validación de checkout del backend y el refresco de carta del storefront. La interfaz mantiene el carrito y señala el artículo rechazado. La nota no anuncia cancelación retroactiva de pedidos ya creados. Evidencias en `ingredient-taxonomy-v2-audit-2026-09-18.md`.

## Familias de ingredientes para restaurantes — borrador local

`ingredientRestaurantTaxonomyAnnouncementDraft`, en `data/backofficeAnnouncements.js`, incluye ES/EN/IT/FR/PT y permanece fuera de `backofficeAnnouncements`. Al publicar la organización nueva del catálogo y el inventario, fijar fechas reales de publicación y caducidad y añadirla al feed después de comprobar backend y storefront. No requiere aumentar la revisión de otros avisos. Véase `ingredient-taxonomy-v2-implementation.md`.

## Lectura de avisos uno a uno — ajuste local pendiente de publicación

Los avisos se muestran sin las pestañas Pendientes e Historial. Abrir Avisos con lecturas pendientes presenta directamente la primera ficha; marcarla como leída avanza a la siguiente. Al terminar las novedades, el diálogo muestra «Estás al día» y el botón Historial. Este acceso también aparece al abrir Avisos cuando ya no quedan novedades por leer. El historial permite abrir una ficha y volver a su lista, sin repetir los avisos leídos. La lista y el contenido guardado se limitan a los 10 avisos leídos más recientes por fecha de publicación, de más nuevo a más antiguo. Los historiales anteriores se recortan automáticamente, conservando todos los comprobantes de lectura para que los avisos retirados no vuelvan a notificarse. El contador también queda limitado a 10.

Las alertas SMS siguen el saldo real. Posponerlas no las marca como leídas ni las archiva; si queda una alerta operativa después de leer las novedades, el cierre del recorrido indica que la recarga sigue pendiente, sin afirmar que todo está al día. Se conservan las claves de lectura y las traducciones. La nota existente se adapta sin cambiar su identificador ni revisión. Publicar este ajuste del storefront antes o junto con el catálogo del backend.

## Pendientes e historial — 17 de septiembre de 2026

La apertura manual de Avisos ahora muestra una bandeja de **Pendientes** y un **Historial**. Antes, abrir Avisos volvía a encolar todas las novedades, incluidas las que ya estaban marcadas como leídas; esto podía mostrar el cartel con «Leído» y «Continuar», como en la captura reportada.

Marcar como leído, desde una ficha o desde la lista, mueve la novedad al historial. Los carteles automáticos y su cola excluyen las lecturas nuevas, incluidas las recibidas de otra pestaña. Las lecturas anteriores mantienen sus claves `id:revision` y migran al historial cuando su contenido está disponible. Un cambio real de revisión puede volver a notificar; no se han cambiado las revisiones publicadas para esta corrección.

El historial guarda el contenido y todas sus traducciones por negocio en este navegador, por lo que una novedad leída sigue consultable cuando caduca o sale del feed. Sus entradas también cuentan como comprobantes de lectura. Los comprobantes ya no se recortan a los últimos 500. Se conservan las lecturas simultáneas de otras pestañas; si el almacenamiento falla, hay respaldo en memoria durante la sesión de la página. No hay sincronización entre dispositivos u orígenes y borrar los datos del navegador elimina este historial; una novedad ya retirada antes de esta actualización no puede reconstruirse solo a partir de su identificador antiguo.

Las alertas operativas SMS conservan su comportamiento: se resuelven con el saldo, no al marcarlas como leídas. Su destino continúa conectado al formulario de recarga existente.

Validación: 22 pruebas de interfaz, 7 de backend, compilación de producción y recorrido con Edge en escritorio, 393 px y 320 px. Se verificaron archivo desde la lista, consulta de historial, recarga sin repetición, traducciones y teclado. Capturas en `../output/notification-inbox/`. La corrección se publicó en producción el 17 de septiembre de 2026 (storefront 2314d2f). No requiere migración. `notificationInboxAnnouncement` está activa en ES/EN/IT/FR/PT tras comprobar la publicación del backend y el storefront.

Implementación del 12 de septiembre de 2026. Requiere publicar tanto el backend como el storefront. No necesita migraciones ni cambios en el proceso de cobro.

## Saldo de SMS

`GET /api/backoffice-notifications/:partnerId` lee `Partner.smsCredits` y `smsLowBalanceThreshold`. Responde sin caché con avisos ordenados por urgencia. Es una lectura del mismo saldo que utiliza la compra de SMS; no consulta ni modifica el saldo del proveedor.

- Saldo bajo: umbral del negocio, actualmente 50 por defecto.
- Urgente: de 1 a 10 créditos, incluso si el umbral configurado es menor.
- Agotado: 0 créditos. Los mensajes largos pueden consumir varios créditos.
- La alerta desaparece cuando el saldo supera el umbral. No se puede marcar como resuelta desde el cartel.

El storefront comprueba el saldo al montar el backoffice, cada 60 segundos mientras la pestaña está visible, al recuperar el foco o la conexión y al recibir `volta:sms-balance-changed`. Cancela peticiones al salir. Un error se muestra en Avisos y conserva el último resultado con una indicación de que puede estar desactualizado.

Si falla la ruta de avisos, el storefront consulta el saldo en la ruta existente `/api/sms-credits/:partnerId`. Una respuesta válida permite seguir mostrando las alertas de saldo y señala que las novedades están temporalmente pendientes. Un saldo desconocido nunca se convierte en cero. No hay lectura alternativa ante errores de autenticación, autorización o `partner_not_found`. La comprobación siguiente vuelve a intentar la ruta de avisos. Así se tolera que frontend y backend se actualicen en momentos distintos.

Los avisos operativos vuelven en cada apertura del backoffice o inicio de sesión mientras siga el problema. Dentro de una misma apertura no interrumpen por cada SMS consumido: reaparecen al cambiar de nivel o si el problema se resuelve y vuelve a producirse.

`Recargar ahora` abre `/Backoffice?section=sms-credits`, selecciona Clientes → Comunicación y enfoca el formulario `SmsCreditsPanel` existente. La compra sigue usando `/api/sms-credits/:partnerId/checkout-session` y el mismo retorno `sms_payment` de Stripe.

## Publicar una mejora o un aviso

Añadir la nota a `data/backofficeAnnouncements.js` en el mismo cambio que entrega la mejora. El registro se publica con el backend y llega a las sesiones abiertas en su siguiente comprobación. Los mensajes describen la función y su utilidad para el administrador; no se extraen automáticamente mensajes técnicos de Git. Un commit sin una entrada no genera una novedad.

```js
{
  id: "mejora-entregas-2026-09",  // único, estable
  revision: 1,                    // incrementar para pedir otra lectura
  publishedAt: "2026-09-15T08:00:00.000Z",
  expiresAt: "2026-12-15T08:00:00.000Z", // opcional
  category: "improvement",       // improvement | maintenance | notice
  severity: "info",              // info | warning | urgent | critical
  title: "Una mejora para tus entregas",
  message: "Explica qué cambió y cómo usarlo.",
  detail: "Contexto adicional opcional.",
  // partnerIds: [7],            // opcional; sin este campo llega a todos
  action: { label: "Ver configuración", target: "settings" }, // opcional
}
```

Destinos admitidos: `sms-credits`, `communications`, `settings`, `settings-tracking`. Los destinos son internos y predefinidos. No se renderiza HTML de los avisos. Se omiten notas futuras, caducadas, inválidas o destinadas a otros negocios. Retirar una nota del catálogo la retira también del centro de avisos.

El idioma sigue el selector del backoffice (ES, EN, IT, FR, PT). El título del centro en inglés es **Notifications** y los avisos urgentes son **Alerts**. Los textos generales y las alertas de saldo usan `createBackofficeTranslator`; las fechas y cantidades usan el mismo idioma. Cambiarlo no crea otra notificación ni reinicia la lectura.

En cada novedad, los campos raíz contienen el texto español. Incluir `translations.en`, `translations.it`, `translations.fr` y `translations.pt`, cada uno con `title`, `message` y, si corresponde, `detail` y `actionLabel`. El catálogo de producción se valida en pruebas para que todas las notas incluyan los cuatro idiomas. El cliente mantiene compatibilidad con notas antiguas sin traducciones; si falta el idioma solicitado, usa inglés cuando existe y después el texto original.

Las novedades dejan de abrirse al marcarlas como leídas y permanecen en Avisos mientras sigan publicadas. Cerrar con × o Escape no las marca como leídas. Las lecturas se guardan en este navegador por negocio y revisión; no se sincronizan entre dispositivos. Si el almacenamiento está bloqueado, funcionan durante la apertura actual. No hay editor de publicaciones en Global Manager: las notas se mantienen en el registro de código.

## Validación

`node --test tests/backofficeNotifications.test.js` comprueba umbrales, fechas, audiencias, enlaces, aislamiento por negocio y errores de lectura. Está incluido también en `npm test`; cada publicación valida todo el catálogo.

En el storefront: `node node_modules/react-scripts/bin/react-scripts.js test --watchAll=false --runInBand --runTestsByPath src/components/Backoffice/Notifications/BackofficeNotifications.test.jsx`, seguido de `npm run build`.

Validación local completada: 30 pruebas de backend (avisos, créditos/Telnyx y notificaciones de seguimiento), 9 del centro de avisos, compilación de producción y recorrido de navegador con saldo y cobro simulados. Se comprobaron escritorio de 1440 px, móvil de 393 y 320 px, prioridad de alertas, teclado, lectura persistida, enlace directo y llamada al checkout existente. Las pruebas no enviaron SMS ni realizaron pagos.

### Traducciones y corrección de conexión, 12 de septiembre

La captura del usuario mostraba el resultado de una ruta inexistente. Se verificó HTTP 404 en `/api/backoffice-notifications/1` y HTTP 200 con 0 créditos en `/api/sms-credits/1`. El proceso local de Node todavía no había cargado la nueva ruta. Tras reiniciarlo, la ruta de avisos responde HTTP 200, saldo agotado y las novedades con EN/IT/FR/PT. El storefront local sirve la nueva compilación `main.854f884d.js`.

Pasaron las 6 pruebas del backend y las 15 del centro de avisos, incluida la lectura alternativa, sus errores, todos los idiomas y conservación de recibos. Compilación correcta. En una vista local aislada que permite únicamente lecturas se comprobó el saldo real de MyCrushPizza: 0 SMS. El navegador mostró la alerta en inglés, la cambió a español con el selector y mantuvo la alerta en inglés simulando HTTP 404 en la ruta de novedades. No se enviaron SMS ni se abrieron pagos. Esta comprobación no despliega los cambios en producción.
## Reparto y revisión manual — borrador local del 18 de septiembre

`checkoutDeliveryAnnouncementDraft` contiene ES/EN/IT/FR/PT y permanece fuera del feed. Publicar con backend, storefront y POS actualizados, tras la comprobación del Sunmi. Explica la revisión de tarifa antes de confirmar y la señal de reparto pendiente de comprobación humana. No anuncia que toda dirección aceptada tenga cobertura verificada. Véase `checkout-delivery-repair-2026-09-18.md`.
# Número corto y acceso a tiendas — borrador local del 8 de octubre de 2026

`orderCommunicationAndStoreSelectionAnnouncementDraft` contiene ES/EN/IT/FR/PT y permanece fuera del feed. Activarlo tras desplegar y verificar juntos backend y storefront. Describe los números visibles de pedido iguales al POS y la entrada directa cuando no hay que elegir entre varias tiendas, conservando la cobertura de reparto. [Alcance y verificaciones](order-code-store-selection-2026-10-08.md).
## Comandas espaciales — borrador local del 16 de octubre de 2026

`pizzaSpatialAnnouncementDraft`, reexportado desde el catálogo, contiene ES/EN/IT/FR/PT y permanece fuera del feed. Publicar con fechas y audiencia reales tras validar impresión física y actualizar web/POS. La APK 0.3.24/código 27 se publicó y asignó a los tres SUNMI el 16 de octubre; instalación e impresión física pendientes de confirmar. El constructor visual permanece como experimento local. Véase `../../volta-storefront/docs/pos/spatial-ticket-2026-10-15.md`.

## Bases por categoría — borrador del 16 de octubre de 2026

`categoryBasePricingAnnouncementDraft` (ES/EN/IT/FR/PT) queda fuera del feed hasta aplicar la migración y publicar backend y storefront coordinadamente. El negocio fija el precio de cada tamaño desde el icono de personalización; Global Manager conserva las capacidades. Los tamaños sin importe no se ofrecen para armar. Detalle y verificación: [Precio de bases](category-base-prices-2026-10-16.md).

## Armado, bases y comandas — publicación del 16 de octubre de 2026

Activados los tres avisos traducidos después de verificar backend 8f7d277 y storefront 5dc802e en producción. El constructor visual está habilitado públicamente; los precios proceden de la configuración del negocio. La nota del POS describe la APK disponible y pide comprobar Impresión de prueba, sin afirmar instalación ni validación física. Fecha de los avisos: 2026-10-16T11:18:11.416Z.
# Confirmación de cancelación del alta — 24 de octubre de 2026

El enlace de contratación requiere una segunda confirmación antes de solicitar la cancelación; volver al contrato conserva el expediente abierto. La ruta pública exige también la confirmación explícita. Nota traducida a ES/EN/IT/FR/PT, publicada con el backend después de verificar storefront `4180aee`, Railway `9338d8eb-6978-4b52-bf92-cccef8efbce4` SUCCESS, bundle `main.73283366.js`.

Las operaciones internas de pago simulado se distinguen de los cobros reales en el contrato, el backoffice y el correo posterior. No existe una ruta pública para crearlas. Requieren auditoría administrativa, expediente sin pago ni firma y sin recarga SMS; conservan el contrato y su hash. La firma corresponde al representante. Cerrar una simulación no solicita devolución a Stripe.

Validación: 52 pruebas de contratación, correos, modalidades y acceso; 10 de interfaz; compilación de producción correcta. Las pruebas comprueban ausencia de activación antes de firmar, ausencia de cargos y devoluciones para simulaciones, y activación única posterior a la firma.

# Carrito y retorno de pago — publicación del 11 de diciembre de 2026

`storefrontCheckoutContextAnnouncementDraft` se activa en ES/EN/IT/FR/PT tras verificar backend `1c781e7` y después storefront `339a48d`, ambos en SUCCESS. El retorno incompleto y la cancelación conservaron el carrito en producción. La confirmación válida y el aislamiento A/B se verificaron con datos locales en navegador y pruebas automatizadas; sin cargos reales. Reutiliza configuraciones existentes. [Alcance, pruebas y orden de publicación](storefront-checkout-context.md).

## Identidad de enlaces comerciales · 29 de diciembre de 2026

Se activa la revisión 1 de `commercialPreviewAnnouncementDraft` en los cinco idiomas tras comprobar el backend `834b3ab` y el storefront `0364d56` en producción. Las 13 rutas públicas devolvieron la identidad esperada con siete agentes simulados. Se comprobaron 26 cupones públicos y tres campañas QR con datos reales sin consumirlos ni enviar SMS. Los contadores se conservaron. La presentación final en cada aplicación de mensajería depende de su cliente y su caché.
