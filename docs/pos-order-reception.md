# Aceptación y rechazo de pedidos web

## Despliegue gradual

1. Aplicar la migración `20261226103000_order_reception` y generar Prisma Client. La migración no crea plazos para pedidos anteriores.
2. Publicar el backend y después el storefront. Asignar el POS 0.3.33. Activar el rechazo manual con `POS_ORDER_RECEPTION_ENABLED=true`. Los pedidos sin plazo siguen disponibles en la cola y admiten el flujo antiguo de cocina.
3. Verificar la cola de SMS (`POS_OUTBOX_ENABLED=true`), la clave de Stripe del backend y el webhook de checkout. Para conciliar cambios posteriores del proveedor, incluir `refund.updated` y `refund.failed` en la suscripción del webhook.
4. Con `POS_ORDER_AUTO_IF_COMPATIBLE=true` el servidor solo da plazo a pedidos nuevos si toda la red operativa es compatible y la sucursal tiene una sesión activa compatible. Se comprueba de nuevo al vencer. Si falla la comprobación el pedido pasa a gestión manual. Se usa la ventana de 15 minutos de Red de POS, con la versión instalada (código 36 o superior) y el aviso de compatibilidad de las sesiones web. Los plazos no se asignan retroactivamente. Publicar el aviso del backoffice sobre los cinco minutos solo cuando se haya completado la actualización.
5. Para suspender la creación de plazos nuevos, usar `POS_ORDER_RECEPTION_ENABLED=false` junto con `POS_ORDER_RECEPTION_DRAIN=true`. Mantener el modo de drenaje para las recepciones previas, sus reembolsos y el historial de incidencias. No volver a una versión del servidor que desconozca estos estados mientras haya trabajos pendientes.

## Control operativo

- Para los tickets con cuenta atrás, el reloj del servidor rige los cinco minutos. Para una compra programada fuera de horario, el plazo empieza en la próxima apertura calculada con StoreHours y la zona horaria del servicio. Puede aceptarse antes.
- Cada ticket requiere una decisión independiente. Si vence mientras está abierto el formulario de rechazo, prevalece el vencimiento. El barrido comprueba plazos cada tres segundos. Una petición posterior al plazo también comprueba el vencimiento dentro de la transacción.
- La cancelación retira la venta de los saldos y registra la incidencia y las devoluciones pendientes. Movimientos muestra motivo, terminal, horas y estado. No hay un cargo adicional de gastos a la tienda ni una pausa automática.
- El efectivo pendiente no genera devolución de la venta. Cada sesión cobrada de Stripe tiene su propia devolución. Un Boost incluido en la compra queda cubierto por la devolución íntegra. Un Boost pagado aparte se concilia por separado, incluso si termina después de la cancelación.
- Si aparece «Requiere revisión», comprobar en Stripe la referencia de la sesión y la devolución existente antes de actuar. Una devolución parcial externa, credenciales incorrectas o referencias incompatibles requieren conciliación. No reemitir automáticamente una devolución ambigua.
- La notificación de cancelación pasa por la misma configuración SMS de seguimiento y sus créditos. El estado se consulta en el enlace de seguimiento. Las observaciones de cocina permanecen en el backoffice.

## Pruebas aisladas

Usar bases locales desechables con la migración aplicada. Las pruebas de integración solo se ejecutan si se proporciona `RECEPTION_TEST_DATABASE_URL` con host 127.0.0.1, puerto explícito y la base de pruebas indicada. Definir también `DATABASE_URL` con la misma URL local en el proceso. Desactivar cualquier servidor externo que use esas bases. Los registros sintéticos permanecen en ellas para inspección.

- `can01_test` para `node --test tests/orderReception.integration.test.js`.
- `can01_test_matrix` para `node --test tests/orderReceptionMatrix.integration.test.js`. Intercepta el transporte de Stripe. Prueba dos negocios, cuatro sucursales, EUR y USD.
- `node --test tests/orderRefunds.test.js tests/checkoutPaymentConfirmation.test.js tests/orderNotifications.test.js tests/posUi.test.js tests/backofficeNotifications.test.js` usa datos simulados.
