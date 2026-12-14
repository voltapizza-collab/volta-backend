# Recuperación de pago en el storefront · P0

## Alcance y publicación

Los intentos nuevos de la tienda usan una clave aleatoria de 256 bits guardada en el navegador por negocio y sucursal. La clave viaja en el cuerpo de las solicitudes. Evitar registrarla en logs, métricas o URLs. Solo se persiste un hash ligado al negocio y la sucursal, una huella de las condiciones de compra, la relación con la venta y una marca de fallo definitivo. No se copian tarifas, horarios, perfiles ni credenciales de Stripe.

1. Publicar primero backend con Prisma generado y la migración aditiva `20261214170000_checkout_attempt`. La restricción de clave única forma parte de la protección contra dos solicitudes simultáneas. Se mantiene la ruta anterior para clientes antiguos.
2. Verificar la migración y la disponibilidad de las rutas antes de publicar la tienda. Publicar después el storefront. El aviso `storefrontPaymentRecoveryAnnouncementDraft` queda en borrador hasta verificar ambos despliegues.
3. Probar con Stripe y ventas simulados. Si se revierte, retirar primero el frontend nuevo y conservar la tabla para los intentos en curso.

## Estados y controles

- Al restaurar una pestaña, volver desde Stripe o reabrir la tienda, `POST /api/checkout/session/status` consulta el estado sin crear ni confirmar ventas. El retorno de la URL no autoriza el pago.
- Para un pago abierto, `/session/resume` pasa por los validadores habituales de disponibilidad, precio, método, cupón, destino, mínimo y hora. Contrasta la huella y recupera el mismo enlace desde Stripe. Nunca crea una venta. Una reserva propia se excluye solo para comprobar ese mismo cupón.
- Para cambiar de método o revisar el carrito, `/session/close` solicita el cierre de la sesión abierta, vuelve a leerla y solo permite cambiar si está vencida sin cobrar. Un pago confirmado durante el cierre tiene prioridad. Se reutiliza `/session/confirm` para conciliarlo.
- Ante un resultado incierto se mantiene bloqueada la compra. Hay comprobación manual y al recuperar conexión. Si la primera solicitud todavía no aparece, solo se puede reenviar con la misma clave. La venta y el registro de intento se escriben en la misma transacción.
- El vencimiento verificado habilita una clave sucesora común a las pestañas. El cliente debe volver a revisar el carrito y confirmar la operación. El mecanismo de vencimiento de cupones existente sigue vigente.

## Límites

La recuperación automática depende del almacenamiento del mismo navegador y de la misma sucursal. Las sesiones históricas sin clave solo cuentan con el flujo de confirmación por referencia de Stripe. No se reactivan enlaces vencidos. Si el servidor guardó la venta pero perdió toda referencia de Stripe y no hay constancia de fallo definitivo, el resultado queda pendiente de conciliación. No liberar reservas ni autorizar un segundo pago basándose en el reloj local.

## Verificación sin operaciones reales

- Backend con datos en memoria y transporte simulado en `tests/checkoutRecovery.test.js`, además de las pruebas de confirmación, precios, disponibilidad, reparto, cupones, Stripe y avisos.
- Storefront con respuestas simuladas en `StorePage.payment.test.jsx`, `StorePage.context.test.jsx` y `StorePage.coupon-entry.test.jsx`. Incluyen Atrás, recarga, pérdida de red, confirmación tardía, tiendas distintas y conservación del carrito editado.
- [Estados de Stripe Checkout](https://docs.stripe.com/api/checkout/sessions/object) y [cierre de sesiones abiertas](https://docs.stripe.com/api/checkout/sessions/expire).
