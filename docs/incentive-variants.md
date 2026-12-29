# Presentaciones de incentivos

En el backoffice, abre Incentivos y edita la recompensa. Los productos con varias presentaciones requieren una selección explícita. Si hay una sola, aparece junto al producto. Una recompensa antigua sin identificar o con una presentación retirada requiere confirmación incluso si queda una sola opción.

## Catálogo

Cada producto vendible tiene un mapa JSON `MenuPizza.variantIdsBySize`. Los códigos de tamaño siguen siendo las claves de precio, descripción y receta. El UUID se crea en el servidor. La referencia del premio es `Incentive.rewardVariantId` y se valida dentro del producto y del negocio del incentivo.

Al editar el catálogo se conservan los UUID de las claves vigentes. Para renombrar un código por API hay que enviar el UUID anterior bajo la nueva clave en `variantIdsBySize`, junto con los tamaños, precios, descripciones y recetas actualizados. Retirar un código y volver a crearlo genera una identidad nueva. Ningún importador debe copiar el mapa de otro producto. Para altas y ediciones desde código se utiliza `catalogVariantIds`.

## Revisión y canje

La migración solo vincula automáticamente productos con un único tamaño configurado. Para localizar vínculos pendientes o retirados, consultar la lista de incentivos de cada negocio y revisar los registros con `rewardVariant` nulo. Revisar también los avisos de disponibilidad por sucursal. Si el producto se reactiva sin cambios en su identidad, la recompensa puede volver a aparecer en su horario habitual.

La API pública omite premios inválidos. La carta filtra la disponibilidad local y el pago comprueba de nuevo el catálogo y el incentivo con los registros bloqueados. Una presentación retirada nunca se sustituye durante el pago. El cliente puede conservar el carrito, quitar el premio o aceptar la oferta vigente si cumple sus condiciones.

El desbloqueo se calcula sobre el carrito elegible. No existe un saldo independiente de premios. Los pedidos ya creados conservan su propia copia en `Sale.products`, incluidos los que estaban pendientes de pago. No actualizar sus líneas desde el catálogo actual. El flujo de recuperación revalida el pedido antes de reanudar el pago.

## Pruebas

Ejecutar `node --test tests/incentiveVariants.test.js tests/checkoutPricing.test.js tests/sizeDescription.test.js tests/productNotices.test.js`. En el storefront ejecutar `npm test -- --watchAll=false --runInBand IncentivesPanel StorePage.product-flow OrderTracking SpatialTickets`.
