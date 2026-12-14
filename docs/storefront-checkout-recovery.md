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

## P1 · Global Manager → Estudios de compra → Recuperación en Stripe

El interruptor, los filtros, el periodo y las exclusiones son los del estudio en curso. El informe y el CSV se sirven únicamente al administrador global. No se crean acciones en MET-02 ni se asocian con los recorridos voluntarios. El cambio no requiere configuración por pizzería.

- Una interrupción empieza en la primera reanudación aceptada, cierre verificado, caducidad o fallo asíncrono que Stripe confirma. Una consulta de estado, un pago pendiente y una primera compra normal no bastan. Una pestaña cerrada sin retorno se detecta cuando Stripe notifica el vencimiento.
- El servidor sigue la clave sucesora que genera la P0, siempre en el mismo negocio y sucursal. La fecha y la modalidad se toman de la primera interrupción. Un reintento posterior a medianoche puede contar para el día de origen. Se cuentan compras, no clientes únicos.
- La recuperación requiere una venta web confirmada en Stripe en la sesión original o una sucesora antes de cumplir 24 horas. El efectivo confirmado se desglosa aparte. El total incluye las recuperaciones recientes. Solo entran en la tasa las compras con 24 horas completas observadas. El cierre del estudio detiene el seguimiento.
- La tabla CheckoutAttempt conserva temporalmente la referencia derivada de la sucesora y tres marcas de tiempo. La limpieza habitual del estudio las retira sin tocar las claves operativas. La consulta del informe no llama a Stripe ni entrega claves ni datos de contacto.
- Las escrituras de medición son independientes del cobro. Un fallo de telemetría puede reducir el recuento. Los intentos anteriores a la publicación y las compras sin continuidad verificable quedan fuera. No se estiman ventas recuperadas a partir del teléfono, del importe o de similitudes en los productos.
