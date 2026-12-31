import { pizzaSpatialAnnouncementDraft, pizzaWorkbenchAnnouncementDraft, categoryBasePricingAnnouncementDraft, pizzaSauceLayersAnnouncementDraft } from './pizzaSpatialAnnouncement.js';
import { foodPackagesAnnouncementDraft } from './foodPackagesAnnouncement.js';
// Publish only after both the CRM and claim endpoints are live.
export const customerContactsAnnouncementDraft = {
  id: 'customer-contact-checks-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Teléfonos completos en Clientes',
  message: 'Introduce el prefijo internacional al guardar un número extranjero. Si el teléfono ya tiene ficha, búscala en Clientes. La galería comprueba la disponibilidad del cupón antes de crear una ficha.',
  translations: {
    en: { title: 'Full phone numbers in Customers', message: 'Include the country code when saving a foreign number. If it already has a record, look it up in Customers. The gallery checks coupon availability before creating a record.' },
    it: { title: 'Numeri completi in Clienti', message: 'Includi il prefisso internazionale per i numeri esteri. Se il numero ha già una scheda, cercala in Clienti. La galleria verifica la disponibilità del coupon prima di creare una scheda.' },
    fr: { title: 'Numéros complets dans Clients', message: 'Indiquez le préfixe international pour un numéro étranger. Si une fiche existe déjà, recherchez-la dans Clients. La galerie vérifie la disponibilité du coupon avant de créer une fiche.' },
    pt: { title: 'Números completos em Clientes', message: 'Inclua o indicativo internacional nos números estrangeiros. Se já existir uma ficha, procure-a em Clientes. A galeria verifica a disponibilidade do cupão antes de criar uma ficha.' },
  },
};

// Activate after both the preview endpoint and storefront HTML are live.
export const commercialPreviewAnnouncementDraft = {
  id: 'commercial-link-previews-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Tu pizzería aparece primero al compartir enlaces',
  message: 'Revisa el nombre y el logotipo en el backoffice. Los enlaces de tu tienda, carta y cupones los usan en la vista previa. Tus códigos QR siguen funcionando. Algunas aplicaciones pueden tardar en actualizar la imagen.',
  translations: {
    en: { title: 'Your pizzeria comes first in shared links', message: 'Check your name and logo in the backoffice. Your store, menu and coupon links use them in previews. Existing QR codes still work. Some apps may take time to refresh the image.' },
    it: { title: 'La tua pizzeria in primo piano nei link condivisi', message: 'Controlla nome e logo nel backoffice. Le anteprime dei link a negozio, menu e coupon li usano. I codici QR restano validi. Alcune app possono impiegare tempo per aggiornare l’immagine.' },
    fr: { title: 'Votre pizzeria en tête des liens partagés', message: 'Vérifiez votre nom et votre logo dans le backoffice. Ils apparaissent dans les aperçus des liens vers la boutique, la carte et les coupons. Vos codes QR restent valables. Certaines applications peuvent tarder à actualiser l’image.' },
    pt: { title: 'A sua pizzaria em destaque nos links partilhados', message: 'Verifique o nome e o logótipo no backoffice. As pré-visualizações da loja, da ementa e dos cupões usam estes dados. Os códigos QR continuam válidos. Algumas aplicações podem demorar a atualizar a imagem.' },
  },
};

// Publish after the tracking and kitchen interfaces have rolled out together.
export const storefrontScheduleChangeAnnouncementDraft = {
  id: 'storefront-schedule-request-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Solicitudes de horario desde el seguimiento',
  message: 'Actualiza los SUNMI a la versión 0.3.32 o posterior. Hasta marcar el pedido como listo, el cliente puede solicitar una hora disponible. En el POS, abre el aviso y acepta o rechaza el cambio. Solo al aceptar cambia la hora. Se conserva el Boost pagado. Si imprimiste el ticket anterior, vuelve a imprimirlo.',
  translations: {
    en: { title: 'Time requests from order tracking', message: 'Update SUNMI terminals to version 0.3.32 or later. Customers can request an available time until the order is ready. Open the alert in the POS to accept or reject. Only acceptance changes the time. Paid Boost is kept. Reprint any existing ticket.' },
    it: { title: 'Richieste di orario dal tracciamento', message: 'Aggiorna i terminali SUNMI alla versione 0.3.32 o successiva. Fino a quando l’ordine non è pronto il cliente può richiedere un orario disponibile. Apri l’avviso sul POS per accettare o rifiutare. Solo se accetti cambia l’orario. Il Boost pagato resta valido. Ristampa il ticket se già stampato.' },
    fr: { title: 'Demandes d’horaire depuis le suivi', message: 'Mettez à jour les terminaux SUNMI vers la version 0.3.32 ou ultérieure. Le client peut demander un créneau disponible tant que la commande n’est pas prête. Ouvrez l’alerte sur le terminal pour accepter ou refuser. Seule l’acceptation modifie l’heure. Le Boost payé est conservé. Réimprimez le ticket si nécessaire.' },
    pt: { title: 'Pedidos de horário no acompanhamento', message: 'Atualize os terminais SUNMI para a versão 0.3.32 ou posterior. Até a encomenda estar pronta, o cliente pode pedir um horário disponível. Abra o aviso no POS para aceitar ou recusar. A hora só muda se aceitar. O Boost pago mantém-se. Se já imprimiu o talão, volte a imprimi-lo.' },
  },
};

// Publish only after the new tracking view is live.
export const storefrontTrackingDetailsAnnouncementDraft = {
  id: 'storefront-tracking-details-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Más detalles en el seguimiento del pedido',
  message: 'El cliente puede consultar el estado, los productos y la dirección y escribir a la tienda. Si programó el pedido, también verá la hora elegida. Si puede avanzar en la cola, verá las posiciones y el precio de Boost antes de pagar.',
  translations: {
    en: { title: 'More order tracking details', message: 'Customers can see the order status, items and address and message the store. Scheduled orders also show the time they chose. If they can move up the queue, they can check positions and the Boost price before paying.' },
    it: { title: 'Più dettagli nel tracciamento degli ordini', message: 'Il cliente può consultare lo stato, i prodotti e l’indirizzo e scrivere al negozio. Per gli ordini programmati vede anche l’orario scelto. Se può avanzare in coda, vede le posizioni e il prezzo di Boost prima di pagare.' },
    fr: { title: 'Plus de détails dans le suivi de commande', message: 'Le client peut consulter l’état de la commande, les produits et l’adresse et écrire au magasin. Pour les commandes programmées, il voit aussi l’heure choisie. S’il peut avancer dans la file, il voit les places et le prix de Boost avant de payer.' },
    pt: { title: 'Mais detalhes no acompanhamento do pedido', message: 'O cliente pode consultar o estado, os produtos e a morada e escrever à loja. Nos pedidos agendados, vê também a hora escolhida. Se puder avançar na fila, verá as posições e o preço do Boost antes de pagar.' },
  },
};

// Scheduled after the coordinated backend and storefront rollout.
export const storefrontOrderTrackingAnnouncementDraft = {
  id: 'storefront-order-tracking-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Seguimiento con tarjeta y en efectivo',
  message: 'El aviso de confirmación por SMS incluye ahora los pedidos en efectivo y se limita a un segmento. Revisa el aviso en los ajustes de SMS de cada tienda. Desde «Mi pedido» el cliente puede volver al seguimiento en el mismo navegador durante 24 horas desde la confirmación o desde la hora programada si es posterior.',
  translations: {
    en: { title: 'Track card and cash orders', message: 'The confirmation SMS now includes cash orders and uses one segment. Check each store’s SMS settings. Customers can reopen tracking from “My order” in the same browser for 24 hours after confirmation or the scheduled time, whichever is later.' },
    it: { title: 'Tracciamento con carta e in contanti', message: 'L’SMS di conferma include anche gli ordini in contanti e usa un solo segmento. Controlla le impostazioni SMS di ogni punto vendita. Da “Il mio ordine” il cliente può riaprire il tracciamento nello stesso browser per 24 ore dalla conferma o dall’orario programmato se successivo.' },
    fr: { title: 'Suivi des commandes par carte et en espèces', message: 'Le SMS de confirmation couvre aussi les commandes en espèces et tient en un seul segment. Vérifiez les paramètres SMS de chaque établissement. Le client retrouve le suivi sous « Ma commande » dans le même navigateur pendant 24 h après la confirmation ou après l’heure prévue si elle est plus tardive.' },
    pt: { title: 'Acompanhamento de pedidos com cartão e em dinheiro', message: 'O SMS de confirmação inclui pedidos em dinheiro e usa um segmento. Verifique as definições de SMS de cada loja. Em «O meu pedido», o cliente pode voltar a acompanhar o pedido no mesmo navegador durante 24 horas após a confirmação ou a hora agendada, se for posterior.' },
  },
};

// Pilot on SUNMI 003 only. Keep out of the public catalogue until fleet rollout.
export const posTicketPurchaseAnnouncementDraft = {
  id: 'pos-ticket-purchase-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Número de compra en el ticket del POS',
  message: 'Junto al nombre del cliente verás (p) en su primera compra, (2) en la segunda y (+99) desde la compra 100. Se cuentan los pedidos confirmados en todas tus sucursales. Al reimprimir se conserva el número original.',
  translations: {
    en: { title: 'Purchase number on POS receipts', message: 'Look next to the customer’s name for (p) on the first purchase, (2) on the second and (+99) from the 100th. Confirmed orders across your locations count. Reprints keep the original number.' },
    it: { title: 'Numero di acquisto sullo scontrino POS', message: 'Accanto al nome trovi (p) al primo acquisto, (2) al secondo e (+99) dal centesimo. Contano gli ordini confermati in tutti i tuoi punti vendita. Le ristampe mantengono il numero originale.' },
    fr: { title: 'Numéro d’achat sur le ticket de caisse', message: 'À côté du nom figurent (p) au premier achat, (2) au deuxième et (+99) dès le centième. Les commandes confirmées de tous vos points de vente comptent. Les réimpressions conservent le numéro initial.' },
    pt: { title: 'Número da compra no talão do POS', message: 'Junto ao nome aparece (p) na primeira compra, (2) na segunda e (+99) a partir da centésima. Contam os pedidos confirmados em todas as tuas lojas. As reimpressões mantêm o número original.' },
  },
};

export const storefrontChangeModeAnnouncementDraft = {
  id: 'storefront-change-mode-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Más espacio para el destino en la carta',
  message: 'La cabecera muestra la modalidad y el destino con una sola acción, Cambiar. El cliente puede pulsar la fila para revisar las opciones de la tienda sin perder el carrito.',
  translations: {
    en: { title: 'More room for the destination on the menu', message: 'The header shows the selected service and destination with one action, Change. Customers can tap the row to review store options without losing their cart.' },
    it: { title: 'Più spazio per la destinazione nel menu', message: 'La testata mostra la modalità e la destinazione con una sola azione, Cambia. Il cliente può toccare la riga per rivedere le opzioni del negozio senza perdere il carrello.' },
    fr: { title: 'Plus de place pour la destination dans le menu', message: 'L’en-tête indique le mode et la destination avec une seule action, Modifier. Le client peut toucher la ligne pour consulter les options du point de vente sans perdre son panier.' },
    pt: { title: 'Mais espaço para o destino no menu', message: 'O cabeçalho mostra a modalidade e o destino com uma única ação, Alterar. O cliente pode tocar na linha para rever as opções da loja sem perder o carrinho.' },
  },
};

export const pauseHistoryAnnouncementDraft = {
  id: 'pos-pause-history-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Historial de pausas por tienda',
  message: 'En Gestionar tienda o en el menú del POS, abre Historial de pausas para consultar cuándo se pausó y reanudó el servicio. Verás los pedidos nuevos por separado de los pagos de Stripe iniciados antes de pausar.',
  translations: {
    en: { title: 'Pause history by store', message: 'Open Pause history in Manage store or the POS menu to see when service paused and resumed. New orders are shown separately from Stripe payments started before the pause.' },
    it: { title: 'Cronologia pause per negozio', message: 'Apri Cronologia pause nella gestione del negozio o nel menu del POS per vedere pause e riprese del servizio. I nuovi ordini sono separati dai pagamenti Stripe iniziati prima della pausa.' },
    fr: { title: 'Historique des pauses par point de vente', message: 'Consultez les pauses et les reprises dans Historique des pauses depuis la gestion du point de vente ou le menu du POS. Les nouvelles commandes sont séparées des paiements Stripe lancés avant la pause.' },
    pt: { title: 'Histórico de pausas por loja', message: 'Abre o Histórico de pausas na gestão da loja ou no menu do POS para consultar pausas e retomas. Os novos pedidos aparecem separados dos pagamentos Stripe iniciados antes da pausa.' },
  },
};

export const operationsPauseAnnouncementDraft = {
  id: 'pos-operations-pause-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Pausa todos los pedidos nuevos desde el POS',
  message: 'Pausar operaciones bloquea los pedidos inmediatos y programados de esa tienda. La carta muestra la pausa. Los pagos ya abiertos en Stripe pueden terminar. Pulsa Reanudar operaciones para volver al horario habitual.',
  translations: {
    en: { title: 'Pause all new orders from the POS', message: 'Pausing operations blocks immediate and scheduled orders for that store. The menu shows the pause. Stripe payments already open can finish. Resume operations to return to regular hours.' },
    it: { title: 'Sospendi tutti i nuovi ordini dal POS', message: 'La pausa blocca gli ordini immediati e programmati del punto vendita. Il menu mostra la pausa. I pagamenti già aperti su Stripe possono concludersi. Riprendi le operazioni per tornare agli orari abituali.' },
    fr: { title: 'Suspendez les nouvelles commandes depuis le POS', message: 'La pause bloque les commandes immédiates et programmées du point de vente. Le menu indique la pause. Les paiements déjà ouverts sur Stripe peuvent se terminer. Reprenez les opérations pour retrouver les horaires habituels.' },
    pt: { title: 'Pause todos os novos pedidos no POS', message: 'A pausa bloqueia os pedidos imediatos e agendados da loja. O menu indica a pausa. Os pagamentos já abertos no Stripe podem ser concluídos. Retome as operações para voltar ao horário habitual.' },
  },
};

export const storefrontScheduleEditAnnouncementDraft = {
  id: 'storefront-schedule-edit-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Cambiar la hora desde el carrito',
  message: 'El cliente puede revisar las franjas de tu tienda y cambiar la hora de recogida o reparto desde el carrito. Si cierra el selector sin confirmar, conserva la hora anterior.',
  translations: {
    en: { title: 'Change the time from the cart', message: 'Customers can review your store’s time slots and change pickup or delivery time from the cart. Closing without confirming keeps the previous time.' },
    it: { title: 'Cambiare orario dal carrello', message: 'Il cliente può consultare le fasce del negozio e cambiare l’orario di ritiro o consegna dal carrello. Se chiude senza confermare, mantiene l’orario precedente.' },
    fr: { title: 'Modifier l’heure depuis le panier', message: 'Le client peut consulter vos créneaux et modifier l’heure du retrait ou de la livraison depuis le panier. Fermer sans confirmer conserve l’heure précédente.' },
    pt: { title: 'Alterar a hora no carrinho', message: 'O cliente pode consultar os horários da loja e alterar a hora de recolha ou entrega no carrinho. Se fechar sem confirmar, mantém a hora anterior.' },
  },
};

export const storefrontCartMinimumAnnouncementDraft = {
  id: 'storefront-cart-minimum-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Completar el pedido mínimo desde el carrito',
  message: 'Si faltan productos para alcanzar el mínimo, el carrito puede sugerir hasta dos opciones de la carta de la tienda. El cliente revisa el tamaño y el precio antes de añadir. Se aplica el mínimo que ya tienes configurado.',
  translations: {
    en: { title: 'Reach the order minimum from the cart', message: 'Below the order minimum, the cart can suggest up to two items from the store menu. Customers check sizes and prices before adding an item. Your existing minimum applies.' },
    it: { title: 'Raggiungere il minimo dal carrello', message: 'Se il minimo non è raggiunto, il carrello può suggerire fino a due prodotti del menu del negozio. Il cliente verifica formato e prezzo prima di aggiungere. Si applica il minimo già configurato.' },
    fr: { title: 'Atteindre le minimum depuis le panier', message: 'Sous le minimum de commande, le panier peut proposer jusqu’à deux articles de la carte du magasin. Le client vérifie la taille et le prix avant l’ajout. Le minimum configuré reste en vigueur.' },
    pt: { title: 'Atingir o mínimo no carrinho', message: 'Abaixo do mínimo, o carrinho pode sugerir até dois produtos da ementa da loja. O cliente confirma o tamanho e o preço antes de adicionar. Mantém-se o mínimo configurado.' },
  },
};

export const storefrontDeliveryReviewAnnouncementDraft = {
  id: 'storefront-delivery-review-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Corregir la dirección desde el carrito',
  message: 'Si falla la comprobación del reparto al pagar, el cliente puede corregir su dirección sin perder el carrito o elegir recogida si la tienda la ofrece.',
  translations: {
    en: { title: 'Edit the address from the cart', message: 'If delivery cannot be confirmed at checkout, customers can edit their address without losing their cart or choose pickup if the store offers it.' },
    it: { title: 'Correggere l’indirizzo dal carrello', message: 'Se la verifica della consegna non riesce al pagamento, il cliente può correggere l’indirizzo senza perdere il carrello o scegliere il ritiro se disponibile.' },
    fr: { title: 'Corriger l’adresse depuis le panier', message: 'Si la livraison ne peut pas être confirmée au paiement, le client peut modifier son adresse sans perdre son panier ou choisir le retrait si le magasin le propose.' },
    pt: { title: 'Corrigir a morada no carrinho', message: 'Se a entrega não puder ser confirmada no pagamento, o cliente pode corrigir a morada sem perder o carrinho ou escolher a recolha se a loja a disponibilizar.' },
  },
};

export const storefrontDrivingRoutesAnnouncementDraft = {
  id: 'storefront-driving-routes-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Reparto por carretera',
  message: 'El radio de reparto se comprueba por carretera desde la tienda al cliente, también antes de pagar y con tarifa fija. Revisa la ubicación de cada tienda y el radio configurado en Entregas.',
  translations: {
    en: { title: 'Delivery by road', message: 'The delivery radius is checked by road from store to customer, including before payment and for flat fees. Check each store’s location and the radius in Delivery settings.' },
    it: { title: 'Consegna su strada', message: 'Il raggio di consegna viene verificato su strada dal negozio al cliente, anche prima del pagamento e con tariffa fissa. Controlla la posizione di ogni negozio e il raggio nelle impostazioni di consegna.' },
    fr: { title: 'Livraison par la route', message: 'Le rayon de livraison est vérifié par la route du magasin au client, y compris avant le paiement et pour les tarifs fixes. Vérifiez la position de chaque magasin et le rayon dans les paramètres de livraison.' },
    pt: { title: 'Entrega por estrada', message: 'O raio de entrega é verificado por estrada da loja até ao cliente, também antes do pagamento e com tarifa fixa. Confirme a localização de cada loja e o raio nas definições de entrega.' },
  },
};

// ENT-05B · Publicada tras verificar el backend y el storefront el 18 de diciembre de 2026.
export const storefrontAddressSuggestionAnnouncementDraft = {
  id: 'storefront-address-suggestion-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Confirmar una dirección escrita a mano',
  message: 'Si hace falta calcular la distancia y el cliente escribe su dirección sin elegir una sugerencia, puede revisar una coincidencia precisa antes de continuar. La tienda mantiene sus reglas de reparto y tarifas.',
  translations: {
    en: { title: 'Confirm a typed address', message: 'When distance is needed and the customer types an address without selecting a suggestion, they can review a precise match before continuing. Your delivery rules and fees still apply.' },
    it: { title: 'Confermare un indirizzo digitato', message: 'Se serve la distanza e il cliente digita un indirizzo senza scegliere un suggerimento, può controllare una corrispondenza precisa prima di proseguire. Restano valide le regole e le tariffe di consegna del negozio.' },
    fr: { title: 'Confirmer une adresse saisie', message: 'Si la distance est nécessaire et que le client saisit une adresse sans choisir de suggestion, il peut vérifier une correspondance précise avant de continuer. Vos règles et tarifs de livraison restent en vigueur.' },
    pt: { title: 'Confirmar uma morada escrita à mão', message: 'Quando é preciso calcular a distância e o cliente escreve a morada sem escolher uma sugestão, pode rever uma correspondência precisa antes de continuar. Mantêm-se as regras e tarifas de entrega da loja.' },
  },
};

// ENT-06 · Publicada tras verificar el backend y el storefront el 18 de diciembre de 2026.
export const storefrontServiceModesAnnouncementDraft = {
  id: 'storefront-service-modes-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Recogida y reparto desde la entrada',
  message: 'Cuando una tienda ofrece ambas opciones, el cliente puede elegir recogida o reparto al entrar y cambiar desde la carta sin perder el carrito. Se mantienen los horarios y las zonas de reparto que ya tienes configurados.',
  translations: {
    en: { title: 'Pickup and delivery from the start', message: 'When a store offers both options, customers can choose pickup or delivery on arrival and switch from the menu without losing their basket. Your existing hours and delivery areas still apply.' },
    it: { title: 'Ritiro e consegna dalla prima schermata', message: 'Se il punto vendita offre entrambe le opzioni, il cliente può scegliere subito tra ritiro e consegna e cambiare dal menu senza perdere il carrello. Restano validi gli orari e le zone di consegna configurati.' },
    fr: { title: 'Retrait et livraison dès l’accueil', message: 'Si le point de vente propose les deux options, les clients peuvent choisir le retrait ou la livraison dès l’accueil puis changer depuis la carte sans perdre leur panier. Vos horaires et zones de livraison restent en vigueur.' },
    pt: { title: 'Recolha e entrega logo à entrada', message: 'Quando a loja oferece as duas opções, o cliente pode escolher recolha ou entrega à entrada e mudar na ementa sem perder o carrinho. Mantêm-se os horários e as zonas de entrega já configurados.' },
  },
};

// PAG-04 · Publicada tras verificar el backend y el storefront el 18 de diciembre de 2026.
export const storefrontPaymentSwitchAnnouncementDraft = {
  id: 'storefront-payment-switch-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Cambiar de método de pago al volver de Stripe',
  message: 'Si un pago queda abierto, el cliente puede retomarlo o elegir otra opción habilitada en la tienda. Antes de cambiar, se comprueba que el pago anterior esté cerrado. El efectivo solo aparece donde ya lo permites.',
  translations: {
    en: { title: 'Switch payment methods after returning from Stripe', message: 'Customers can resume an open payment or choose another option enabled at the store. We verify the previous session is closed before switching. Cash only appears where you already allow it.' },
    it: { title: 'Cambiare metodo di pagamento al ritorno da Stripe', message: 'Il cliente può riprendere un pagamento aperto o scegliere un altro metodo abilitato nel punto vendita. Prima del cambio verifichiamo la chiusura del pagamento precedente. I contanti compaiono solo dove li accetti già.' },
    fr: { title: 'Changer de moyen de paiement au retour de Stripe', message: 'Le client peut reprendre un paiement ouvert ou choisir une autre option activée dans votre point de vente. Nous vérifions que le paiement précédent est clôturé avant le changement. Les espèces apparaissent uniquement là où vous les acceptez déjà.' },
    pt: { title: 'Mudar de método de pagamento ao regressar do Stripe', message: 'O cliente pode retomar um pagamento em aberto ou escolher outra opção ativa na loja. Antes da mudança, verificamos se o pagamento anterior está encerrado. O dinheiro só aparece nas lojas onde já o aceita.' },
  },
};

// CAR-04 · Publicada con el filtro de precios del backend el 15 de diciembre de 2026.
export const storefrontCatalogPricesAnnouncementDraft = {
  id: 'storefront-catalog-prices-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Tamaños con precio en la carta',
  message: 'La carta muestra solo los tamaños con precio base válido. Si falta un producto, abre su ficha en el backoffice, revisa los tamaños marcados y guarda sus precios. Los descuentos se aplican después.',
  translations: {
    en: { title: 'Priced sizes on the menu', message: 'Only sizes with a valid base price appear on the menu. If a product is missing, open it in the backoffice, check the selected sizes and save their prices. Discounts apply afterwards.' },
    it: { title: 'Formati con prezzo nel menu', message: 'Il menu mostra solo i formati con un prezzo base valido. Se manca un prodotto, apri la scheda nel backoffice, controlla i formati selezionati e salva i prezzi. Gli sconti si applicano dopo.' },
    fr: { title: 'Formats avec prix à la carte', message: 'Seuls les formats avec un prix de base valide figurent à la carte. Si un produit manque, ouvrez sa fiche dans le backoffice, vérifiez les formats sélectionnés et enregistrez leurs prix. Les remises s’appliquent ensuite.' },
    pt: { title: 'Tamanhos com preço na ementa', message: 'A ementa mostra apenas tamanhos com um preço base válido. Se faltar um produto, abra a ficha no backoffice, reveja os tamanhos selecionados e guarde os preços. Os descontos são aplicados depois.' },
  },
};

// CAR-03 · Publicada con la validación del backend el 15 de diciembre de 2026.
export const checkoutTrendingPriceAnnouncementDraft = {
  id: 'storefront-trending-checkout-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Precios de Trending al pagar',
  message: 'La carta y el carrito ya excluyen las liquidaciones antes de elegir los productos Trending. Puedes mantener tus ofertas sin cambiar la configuración de la tienda.',
  translations: {
    en: { title: 'Trending prices at checkout', message: 'The menu and cart now exclude clearance items before selecting Trending products. You can keep your offers without changing store settings.' },
    it: { title: 'Prezzi Trending al pagamento', message: 'Il menu e il carrello ora escludono gli articoli in liquidazione prima di scegliere i prodotti Trending. Puoi mantenere le offerte senza modificare le impostazioni del negozio.' },
    fr: { title: 'Prix Trending au paiement', message: 'La carte et le panier excluent les articles en liquidation avant de sélectionner les produits Trending. Vous pouvez conserver vos offres sans modifier les paramètres de la boutique.' },
    pt: { title: 'Preços Trending no pagamento', message: 'A ementa e o carrinho excluem os artigos em liquidação antes de selecionar os produtos Trending. Pode manter as suas ofertas sem alterar a configuração da loja.' },
  },
};

// PRO-02 · Publicada tras verificar el storefront el 15 de diciembre de 2026.
export const storefrontProductCardAnnouncementDraft = {
  id: 'storefront-product-card-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Un toque para abrir el producto',
  message: 'Tocar la foto, el nombre, el precio o el carrito abre la misma ficha. El cliente puede revisar la descripción y elegir sus opciones antes de pulsar «Añadir». Las promociones conservan su funcionamiento.',
  translations: {
    en: { title: 'Tap anywhere on a product to see details', message: 'The photo, name, price and cart icon all open the same product details. Customers can review the description and choose options before tapping “Add”. Promotions work as before.' },
    it: { title: 'Un tocco per aprire il prodotto', message: 'Foto, nome, prezzo e icona del carrello aprono la stessa scheda. Il cliente può leggere la descrizione e scegliere le opzioni prima di toccare «Aggiungi». Le promozioni funzionano come prima.' },
    fr: { title: 'Un geste pour ouvrir la fiche produit', message: 'La photo, le nom, le prix et l’icône du panier ouvrent la même fiche. Le client peut lire la description et choisir ses options avant de toucher « Ajouter ». Les promotions fonctionnent comme avant.' },
    pt: { title: 'Um toque para abrir o produto', message: 'A foto, o nome, o preço e o ícone do carrinho abrem a mesma ficha. O cliente pode ler a descrição e escolher as opções antes de tocar em «Adicionar». As promoções funcionam como antes.' },
  },
};

// CAR-02 · Publicada tras verificar el storefront el 15 de diciembre de 2026.
export const storefrontMinimumHintAnnouncementDraft = {
  id: 'storefront-minimum-hint-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'El pedido mínimo se ve en la carta',
  message: 'Al añadir productos, el cliente ve cuánto le falta para llegar al mínimo. Si ocultaste «Ver pedido», lo verá en la confirmación. Se usa el mínimo que ya configuraste, con los descuentos aplicados y sin contar el envío.',
  translations: {
    en: { title: 'Minimum order guidance on the menu', message: 'As customers add items, they see how much more they need to reach the minimum. If you hid “View order”, the confirmation shows it instead. Your existing minimum applies after product discounts and excludes delivery.' },
    it: { title: 'Ordine minimo visibile nel menu', message: 'Quando aggiunge prodotti, il cliente vede quanto manca per raggiungere il minimo. Se hai nascosto «Vedi ordine», lo vedrà nella conferma. Si usa il minimo già impostato, dopo gli sconti sui prodotti e senza le spese di consegna.' },
    fr: { title: 'Le minimum de commande apparaît sur la carte', message: 'En ajoutant des produits, le client voit le montant manquant pour atteindre le minimum. Si vous avez masqué « Voir la commande », ce montant figure dans la confirmation. Le minimum défini s’applique après les réductions sur les produits et hors frais de livraison.' },
    pt: { title: 'O pedido mínimo aparece na ementa', message: 'Ao adicionar produtos, o cliente vê quanto falta para atingir o mínimo. Se ocultou «Ver pedido», o valor aparece na confirmação. Aplica-se o mínimo já configurado, depois dos descontos nos produtos e sem incluir a entrega.' },
  },
};

// Activa tras la comprobación de backend y storefront.
export const storefrontPaymentRecoveryAnnouncementDraft = {
  id: 'storefront-payment-recovery-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Retomar un pago al volver a la carta',
  message: 'Al volver de Stripe, el cliente puede retomar un pago abierto o cerrarlo para revisar el carrito. Mientras se confirma el resultado, la tienda evita otro intento. Se mantienen los métodos de pago de cada sucursal.',
  translations: {
    en: { title: 'Resume payment on return to the menu', message: 'When returning from Stripe, customers can resume an open payment or close it to review the cart. The store prevents another attempt while it checks the result. Each location keeps its payment methods.' },
    it: { title: 'Riprendere il pagamento al ritorno al menu', message: 'Al ritorno da Stripe, il cliente può riprendere il pagamento aperto o chiuderlo per rivedere il carrello. Durante la verifica si evitano nuovi tentativi. Ogni sede mantiene i propri metodi di pagamento.' },
    fr: { title: 'Reprendre le paiement au retour au menu', message: 'Au retour de Stripe, le client peut reprendre le paiement ou le fermer pour revoir son panier. La boutique bloque toute nouvelle tentative pendant la vérification. Chaque établissement conserve ses modes de paiement.' },
    pt: { title: 'Retomar o pagamento ao voltar ao menu', message: 'Ao regressar do Stripe, o cliente pode retomar o pagamento em aberto ou encerrá-lo para rever o carrinho. A loja bloqueia novas tentativas durante a verificação. Cada loja mantém os seus métodos de pagamento.' },
  },
};

// Borrador pendiente de publicación y verificación del storefront.
export const storefrontEntryPickerAnnouncementDraft = {
  id: 'storefront-entry-picker-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Una entrada más sencilla para tu pizzería',
  message: 'La entrada recuerda la última tienda elegida si sigue disponible y muestra hasta tres opciones por página. Con cuatro o más, permite buscar por código postal, ciudad o nombre y ordenar por cercanía. Revisa las direcciones y coordenadas de tus tiendas.',
  translations: {
    en: { title: 'A simpler welcome page for your pizzeria', message: 'The page remembers the last store selected if it is still available and shows up to three options per page. With four or more, customers can search by postcode, city or name and sort by distance. Check your store addresses and coordinates.' },
    it: { title: 'Un ingresso più semplice per la tua pizzeria', message: 'La pagina ricorda l’ultimo negozio scelto se è ancora disponibile e mostra fino a tre opzioni per pagina. Da quattro negozi in su, i clienti possono cercare per CAP, città o nome e ordinare per distanza. Verifica gli indirizzi e le coordinate dei negozi.' },
    fr: { title: 'Un accueil plus simple pour votre pizzeria', message: 'La page mémorise le dernier établissement choisi s’il reste disponible et affiche jusqu’à trois options par page. À partir de quatre, les clients peuvent rechercher par code postal, ville ou nom et trier par distance. Vérifiez les adresses et les coordonnées géographiques de vos établissements.' },
    pt: { title: 'Uma entrada mais simples para a sua pizzaria', message: 'A página recorda a última loja escolhida se ainda estiver disponível e mostra até três opções por página. A partir de quatro lojas, os clientes podem pesquisar por código postal, cidade ou nome e ordenar por distância. Verifique as moradas e as coordenadas das lojas.' },
  },
};

// Borrador pendiente de publicación y verificación del storefront.
export const storefrontMobileDestinationAnnouncementDraft = {
  id: 'storefront-mobile-destination-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Más espacio para la carta en el móvil',
  message: 'Durante el servicio inmediato, la carta empieza con el método de entrega y el destino. Los avisos vuelven si la tienda está cerrada o en pausa. El carrito sigue mostrando la hora límite para pedir.',
  translations: {
    en: { title: 'More room for the menu on mobile', message: 'When immediate orders are available, the menu starts with the delivery method and destination. Notices return if the store closes or pauses orders. The cart still shows the cutoff time.' },
    it: { title: 'Più spazio per il menu sul cellulare', message: 'Quando si accettano ordini immediati, il menu inizia con la modalità di consegna e la destinazione. Gli avvisi tornano se il negozio chiude o sospende gli ordini. Il carrello mostra ancora l’orario limite.' },
    fr: { title: 'Plus de place pour la carte sur mobile', message: 'Quand les commandes immédiates sont possibles, la carte commence par le mode de livraison et la destination. Les avis reviennent en cas de fermeture ou de pause. Le panier indique toujours l’heure limite.' },
    pt: { title: 'Mais espaço para a ementa no telemóvel', message: 'Quando a loja aceita pedidos imediatos, a ementa começa com o método de entrega e o destino. Os avisos voltam se a loja fechar ou suspender os pedidos. O carrinho continua a mostrar a hora limite.' },
  },
};

// Borrador pendiente de publicación y verificación del storefront.
export const storefrontCouponFeedbackAnnouncementDraft = {
  id: 'storefront-coupon-feedback-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Aplica un cupón sin salir de la carta',
  message: 'La carta confirma el descuento o guarda el cupón si el carrito está vacío o falta un envío compatible. El cliente puede volver a Cupones y desplegar las condiciones sin salir de la carta.',
  translations: {
    en: { title: 'Apply a coupon without leaving the menu', message: 'The menu confirms the discount or saves the coupon if the cart is empty or delivery is not eligible. Customers can reopen Coupons and expand the terms without leaving the menu.' },
    it: { title: 'Applica un coupon senza uscire dal menu', message: 'Il menu conferma lo sconto o salva il coupon se il carrello è vuoto o la consegna non è idonea. Il cliente può riaprire Coupon ed espandere le condizioni senza uscire dal menu.' },
    fr: { title: 'Appliquer un coupon sans quitter la carte', message: 'La carte confirme la réduction ou conserve le coupon si le panier est vide ou si la livraison est inéligible. Le client peut rouvrir Coupons et déplier les conditions sans quitter la carte.' },
    pt: { title: 'Aplicar um cupão sem sair da ementa', message: 'A ementa confirma o desconto ou guarda o cupão se o carrinho estiver vazio ou a entrega não for elegível. O cliente pode reabrir a secção Cupões e expandir as condições sem sair da ementa.' },
  },
};

// MET-02 · Publicado tras verificar el panel y el storefront.
export const storefrontStudyAnnouncementDraft = {
  id: 'storefront-studies-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Estudios temporales de compra',
  message: 'Durante un estudio de Volta, la tienda muestra un aviso y permite excluir el navegador de los recuentos diarios. Los recorridos detallados siguen siendo opcionales. Puedes consultarlos en Pedidos.',
  translations: {
    en: { title: 'Time-limited checkout studies', message: 'During a Volta study, the store displays a notice and lets visitors exclude their browser from daily counts. Detailed journeys remain optional. View them in Orders.' },
    it: { title: 'Studi temporanei sugli acquisti', message: 'Durante uno studio Volta, il negozio mostra un avviso e permette di escludere il browser dai conteggi giornalieri. I percorsi dettagliati restano facoltativi. Puoi consultarli in Ordini.' },
    fr: { title: 'Études temporaires des achats', message: 'Pendant une étude Volta, la boutique affiche un avis et permet d’exclure le navigateur des comptages journaliers. Les parcours détaillés restent facultatifs. Consultez-les dans Commandes.' },
    pt: { title: 'Estudos temporários de compra', message: 'Durante um estudo da Volta, a loja apresenta um aviso e permite excluir o navegador das contagens diárias. Os percursos detalhados continuam a ser opcionais. Consulte-os em Pedidos.' },
  },
};

// MET-01 · Retornos a la carta verificados en producción.
export const storefrontMenuReturnAnnouncementDraft = {
  id: 'storefront-menu-return-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Vuelta a la carta en el recorrido de compra',
  message: 'En Pedidos, revisa las salidas estimadas de la carta. En las nuevas visitas con medición aceptada, si el cliente vuelve a la carta y se detiene allí, ese será el último paso registrado.',
  translations: {
    en: { title: 'Returning to the menu during checkout', message: 'In Orders, check estimated exits from the menu. For new visits with consent, if a customer returns to the menu and stops there, the menu is recorded as the last step.' },
    it: { title: 'Ritorno al menu nel percorso di acquisto', message: 'In Ordini, consulta le uscite stimate dal menu. Per le nuove visite con consenso, se il cliente torna al menu e si ferma lì, il menu viene registrato come ultimo passaggio.' },
    fr: { title: 'Retour à la carte dans le parcours d’achat', message: 'Dans Commandes, consultez les sorties estimées depuis la carte. Pour les nouvelles visites avec consentement, si le client revient à la carte et s’y arrête, la carte devient la dernière étape enregistrée.' },
    pt: { title: 'Regresso à ementa no percurso de compra', message: 'Em Pedidos, consulte as saídas estimadas da ementa. Nas novas visitas com consentimento, se o cliente voltar à ementa e parar aí, a ementa fica registada como a última etapa.' },
  },
};

// INI-02 · Hora límite del turno de cada tienda.
export const storefrontServiceCloseAnnouncementDraft = {
  id: 'storefront-service-close-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Hora límite para pedidos inmediatos',
  message: 'La entrada, la carta y el carrito muestran cuándo termina el turno actual. Si cambia el horario, edita las franjas habituales de cada tienda.',
  translations: {
    en: { title: 'Cutoff for immediate orders', message: 'The welcome page, menu and cart show when the current service ends. To change it, edit the existing hours for each store.' },
    it: { title: 'Orario limite per gli ordini immediati', message: 'La pagina iniziale, il menu e il carrello mostrano la fine del turno in corso. Per modificarla, aggiorna gli orari del negozio.' },
    fr: { title: 'Heure limite des commandes immédiates', message: 'L’accueil, la carte et le panier indiquent la fin du service en cours. Pour la modifier, ajustez les horaires de chaque établissement.' },
    pt: { title: 'Hora limite para pedidos imediatos', message: 'A entrada, a ementa e o carrinho mostram quando termina o turno atual. Para alterar a hora, edite os horários de cada loja.' },
  },
};

// MET-01 · Backend, storefront y panel de Pedidos verificados.
export const storefrontFunnelAnnouncementDraft = {
  id: 'storefront-funnel-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Consulta el recorrido de compra',
  message: 'En Pedidos puedes ver en qué pasos se detienen las visitas que aceptan la medición. Filtra por tienda, periodo, modalidad y servicio para revisar las salidas estimadas.',
  translations: {
    en: { title: 'Explore checkout journeys', message: 'In My Orders, see where opted-in visits stop. Filter estimated exits by store, period, order method and service availability.' },
    it: { title: 'Consulta il percorso di acquisto', message: 'In Ordini puoi vedere dove si fermano le visite con consenso. Filtra le uscite stimate per negozio, periodo, modalità e servizio.' },
    fr: { title: 'Consultez le parcours d’achat', message: 'Dans Commandes, voyez où les visites avec accord s’arrêtent. Filtrez les sorties estimées par magasin, période, mode et service.' },
    pt: { title: 'Consulte o percurso de compra', message: 'Em Pedidos pode ver onde param as visitas com consentimento. Filtre as saídas estimadas por loja, período, modalidade e serviço.' },
  },
};
// Publish after backend and storefront support direct shipping-token creation.
// Publish after the storefront and delivery resolver are available together.
export const closedStoreDeliveryAnnouncementDraft = {
  id: 'closed-store-delivery-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Los pedidos conservan la tienda elegida',
  message: 'Cambiar a delivery conserva la tienda del carrito. Si su recepción online está cerrada, se bloquea el pedido y no se envía a otra tienda.',
  detail: 'Fuera de horario o con el servicio inmediato en pausa, se puede programar en las franjas disponibles. Cerrar la recepción online bloquea también los pedidos programados. Una dirección sin cobertura confirmada ya no se asigna automáticamente a la primera tienda: el cliente debe seleccionar una dirección sugerida con calle y número.',
  translations: {
    en: { title: 'Orders keep the selected store', message: 'Switching to delivery keeps the cart’s store. If online reception is closed, ordering is blocked and the order is not sent to another store.', detail: 'Outside opening hours or while immediate service is paused, customers can schedule an available slot. Closing online reception also blocks scheduled orders. An address without confirmed coverage is no longer assigned automatically to the first store: customers must select a suggested address with a street and number.' },
    it: { title: 'Gli ordini mantengono il negozio scelto', message: 'Passare alla consegna mantiene il negozio del carrello. Se la ricezione online è chiusa, l’ordine viene bloccato senza inviarlo a un altro negozio.', detail: 'Fuori orario o con il servizio immediato in pausa, è possibile programmare nelle fasce disponibili. Chiudere la ricezione online blocca anche gli ordini programmati. Un indirizzo senza copertura confermata non viene più assegnato automaticamente al primo negozio: il cliente deve scegliere un indirizzo suggerito con via e numero.' },
    fr: { title: 'Les commandes conservent le magasin choisi', message: 'Passer à la livraison conserve le magasin du panier. Si la réception en ligne est fermée, la commande est bloquée sans être transférée à un autre magasin.', detail: 'Hors horaires ou lorsque le service immédiat est en pause, les clients peuvent choisir un créneau disponible. Fermer la réception en ligne bloque aussi les commandes programmées. Une adresse sans couverture confirmée n’est plus attribuée automatiquement au premier magasin : le client doit sélectionner une adresse suggérée avec rue et numéro.' },
    pt: { title: 'Os pedidos mantêm a loja escolhida', message: 'Mudar para entrega mantém a loja do carrinho. Se a receção online estiver fechada, o pedido fica bloqueado e não é enviado para outra loja.', detail: 'Fora do horário ou com o serviço imediato em pausa, é possível agendar nas faixas disponíveis. Fechar a receção online bloqueia também os pedidos agendados. Uma morada sem cobertura confirmada deixa de ser atribuída automaticamente à primeira loja: o cliente deve selecionar uma morada sugerida com rua e número.' },
  },
};
export const directDeliveryTokenCreationAnnouncementDraft = {
  id: 'direct-delivery-token-creation-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Crea tokens de envío gratis directo',
  message: 'En Tokens QR, elige Envío gratis · token directo (sin SMS) para un QR físico reutilizable que abre la tienda con el beneficio guardado.',
  detail: 'Descuenta solo el envío compatible en delivery; en recogida no aplica descuento ni reduce el pedido mínimo. Debes elegir el tipo de token. Un descuento fijo en productos no puede llamarse Delivery Free o Envío gratis. La opción de cupón individual por SMS sigue disponible.',
  translations: {
    en: { title: 'Create direct free-delivery tokens', message: 'In QR Tokens, choose Free delivery · direct token (no SMS) for a reusable physical QR that opens the store with the benefit saved.', detail: 'It discounts only eligible delivery fees; pickup has no discount and the order minimum is unaffected. You must select a token type. A fixed product discount cannot be named Delivery Free or Envío gratis. Individual coupons by SMS remain available.' },
    it: { title: 'Crea token diretti per la consegna gratuita', message: 'In Tokens QR, scegli Envío gratis · token directo (sin SMS) per un QR fisico riutilizzabile che apre il negozio con il beneficio salvato.', detail: 'Sconta solo le spese di consegna compatibili; al ritiro non applica sconti e non riduce l’ordine minimo. Devi scegliere il tipo di token. Uno sconto fisso sui prodotti non può chiamarsi Delivery Free o Envío gratis. Resta disponibile il buono individuale tramite SMS.' },
    fr: { title: 'Créez des tokens directs de livraison gratuite', message: 'Dans Tokens QR, choisissez Envío gratis · token directo (sin SMS) pour un QR physique réutilisable ouvrant la boutique avec l’avantage enregistré.', detail: 'Il réduit uniquement les frais de livraison compatibles ; aucun rabais au retrait et aucun effet sur le minimum de commande. Choisissez obligatoirement le type de token. Une réduction fixe sur les produits ne peut pas porter le nom Delivery Free ou Envío gratis. Les bons individuels par SMS restent disponibles.' },
    pt: { title: 'Crie tokens diretos de entrega grátis', message: 'Em Tokens QR, escolha Envío gratis · token directo (sin SMS) para um QR físico reutilizável que abre a loja com o benefício guardado.', detail: 'Desconta apenas os portes compatíveis; na recolha não aplica desconto nem reduz o pedido mínimo. Tem de escolher o tipo de token. Um desconto fixo em produtos não pode chamar-se Delivery Free ou Envío gratis. Os cupões individuais por SMS continuam disponíveis.' },
  },
};
// Publish only after the storefront shipping-coupon fix is deployed and verified.
export const deliveryCouponPickupAnnouncementDraft = {
  id: 'delivery-coupon-pickup-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Cupón de envío sin bloquear la recogida',
  message: 'Al elegir recogida, el cupón de envío queda guardado sin descuento ni consumo y permite continuar el pedido. Al volver a delivery, se comprueba de nuevo.',
  detail: 'El beneficio aparece junto al envío en el resumen y se aplica después de comprobar su tarifa. No reduce el subtotal de productos ni el importe que cuenta para el pedido mínimo. Los descuentos de productos mantienen sus condiciones.',
  translations: {
    en: { title: 'Shipping coupons no longer block pickup', message: 'When pickup is selected, the shipping coupon stays saved without a discount or redemption and the order can continue. Switching back to delivery checks it again.', detail: 'The benefit appears beside shipping in the summary and applies after its fee is checked. It does not reduce the product subtotal or the amount used for the minimum order. Product discounts keep their existing conditions.' },
    it: { title: 'Il buono consegna non blocca il ritiro', message: 'Scegliendo il ritiro, il buono consegna resta salvato senza sconto né utilizzo e si può proseguire con l’ordine. Tornando alla consegna viene verificato nuovamente.', detail: 'Il beneficio compare accanto alla consegna nel riepilogo e si applica dopo la verifica della tariffa. Non riduce il subtotale dei prodotti né l’importo valido per l’ordine minimo. Gli sconti sui prodotti mantengono le proprie condizioni.' },
    fr: { title: 'Le bon de livraison ne bloque plus le retrait', message: 'En choisissant le retrait, le bon de livraison reste enregistré sans réduction ni utilisation et la commande peut continuer. Il est vérifié à nouveau lors du retour à la livraison.', detail: 'L’avantage figure à côté de la livraison dans le récapitulatif et s’applique après vérification de son tarif. Il ne réduit ni le sous-total des produits ni le montant pris en compte pour le minimum de commande. Les réductions sur les produits conservent leurs conditions.' },
    pt: { title: 'O cupão de entrega não bloqueia a recolha', message: 'Ao escolher recolha, o cupão de entrega fica guardado sem desconto nem utilização e pode continuar a encomenda. Ao voltar à entrega, é verificado novamente.', detail: 'O benefício aparece junto à entrega no resumo e é aplicado após verificar a tarifa. Não reduz o subtotal dos produtos nem o valor considerado para o pedido mínimo. Os descontos de produtos mantêm as suas condições.' },
  },
};
// Activate after staff management is deployed for SaaS partners.
export const attendanceAnnouncementDraft = {
  "id": "store-attendance-pilot",
  "revision": 1,
  "category": "improvement",
  "severity": "info",
  "title": "Personal y control horario",
  "message": "Gestiona personas y turnos desde Gestionar tienda → Personal. En el POS de cocina, pulsa el reloj, introduce tu PIN y marca Entrada o Salida. En SUNMI requiere actualizar a la versión 0.3.29.",
  "detail": "Consulta entradas, salidas y horas por fechas y descarga el registro. Fecha y hora aparecen juntas en una sola línea. Las incidencias se revisan por persona; los avisos llegan al Email de la tienda. Se permiten 15 minutos de entrada anticipada y se activa un cierre provisional dos horas después del fin previsto. Una salida posterior se conserva para aceptar o rechazar en el backoffice.",
  "translations": {
    "en": {
      "title": "Staff and time tracking",
      "message": "Manage staff and shifts in Manage store → Staff. On the kitchen POS, tap the clock, enter your PIN and select Clock in or Clock out. SUNMI terminals require version 0.3.29.",
      "detail": "View clock-ins, clock-outs and hours by date and download the records. Date and time appear together on one line. Review incidents for each person; alerts go to the store Email. Clocking in up to 15 minutes early is allowed. A provisional closure is triggered two hours after the planned end. Later clock-outs are retained for approval or rejection in the backoffice."
    },
    "it": {
      "title": "Personale e rilevazione delle presenze",
      "message": "Gestisci persone e turni da Gestisci negozio → Personale. Sul POS di cucina, premi l’orologio, inserisci il PIN e scegli Entrata o Uscita. I terminali SUNMI richiedono la versione 0.3.29.",
      "detail": "Consulta entrate, uscite e ore per data e scarica i registri. Data e ora appaiono insieme su una sola riga. Le anomalie si verificano per persona; gli avvisi arrivano all’Email del negozio. Sono consentiti 15 minuti di anticipo. Due ore dopo la fine prevista si attiva una chiusura provvisoria. Le uscite successive restano registrate per essere accettate o rifiutate nel backoffice."
    },
    "fr": {
      "title": "Personnel et suivi du temps",
      "message": "Gérez le personnel et les horaires dans Gérer le magasin → Personnel. Sur le POS de cuisine, touchez l’horloge, saisissez votre code et choisissez Entrée ou Sortie. Les terminaux SUNMI nécessitent la version 0.3.29.",
      "detail": "Consultez les entrées, sorties et heures par date et téléchargez les relevés. La date et l’heure apparaissent ensemble sur une seule ligne. Les incidents se traitent par personne ; les alertes arrivent à l’Email du magasin. Une entrée jusqu’à 15 minutes en avance est autorisée. Une clôture provisoire intervient deux heures après la fin prévue. Une sortie ultérieure reste enregistrée pour acceptation ou refus dans le backoffice."
    },
    "pt": {
      "title": "Pessoal e controlo de ponto",
      "message": "Gira pessoas e turnos em Gerir loja → Pessoal. No POS da cozinha, toque no relógio, introduza o PIN e escolha Entrada ou Saída. Os terminais SUNMI requerem a versão 0.3.29.",
      "detail": "Consulte entradas, saídas e horas por data e descarregue os registos. A data e a hora aparecem juntas numa única linha. As ocorrências são revistas por pessoa; os avisos chegam ao Email da loja. São permitidos 15 minutos de entrada antecipada. O fecho provisório é ativado duas horas após o fim previsto. Uma saída posterior fica registada para aceitar ou rejeitar no backoffice."
    }
  }
};
// Publish after the menu availability fix and storefront are deployed together.
export const promoAvailabilityAnnouncementDraft = {
  id: 'promo-component-availability-2026-11', revision: 1, category: 'improvement', severity: 'info',
  title: 'Promos disponibles al completo',
  message: 'Las promos se ocultan de la carta cuando falta un producto o tamaño necesario en esa tienda. Vuelven a mostrarse cuando sus componentes están disponibles y la promo sigue vigente.',
  detail: 'La disponibilidad sigue el inventario de productos e ingredientes. Las promos con opciones requieren suficientes productos disponibles para completar cada elección. No necesitas desactivar y reactivar la promo manualmente.',
  translations: {
    en: { title: 'Promos available in full', message: 'Promos are hidden from the menu when a required product or size is unavailable at that store. They return when their components are available and the promo is still valid.', detail: 'Availability follows product and ingredient inventory. Promos with choices require enough available products to complete each choice. You do not need to manually disable and re-enable the promo.' },
    it: { title: 'Promo disponibili al completo', message: 'Le promo vengono nascoste dal menu quando un prodotto o formato necessario non è disponibile nel punto vendita. Ricompaiono quando i componenti sono disponibili e la promo è ancora valida.', detail: 'La disponibilità segue l’inventario di prodotti e ingredienti. Le promo con opzioni richiedono abbastanza prodotti disponibili per completare ogni scelta. Non serve disattivare e riattivare manualmente la promo.' },
    fr: { title: 'Des promos disponibles au complet', message: 'Les promos sont masquées dans la carte lorsqu’un produit ou format nécessaire manque dans cette boutique. Elles réapparaissent lorsque leurs composants sont disponibles et que la promo reste valide.', detail: 'La disponibilité suit le stock des produits et ingrédients. Les promos avec choix nécessitent suffisamment de produits disponibles pour compléter chaque sélection. Inutile de désactiver puis réactiver manuellement la promo.' },
    pt: { title: 'Promoções disponíveis por completo', message: 'As promoções ficam ocultas na ementa quando falta um produto ou tamanho necessário nessa loja. Voltam a aparecer quando os componentes estão disponíveis e a promoção continua válida.', detail: 'A disponibilidade acompanha o inventário de produtos e ingredientes. As promoções com opções exigem produtos disponíveis suficientes para completar cada escolha. Não precisa de desativar e reativar a promoção manualmente.' },
  },
};

// Activate only after the compact POS interface is available on the terminals.
export const posCompactNoticesAnnouncementDraft = {
  id: 'pos-compact-notices-2026-10', revision: 1, category: 'improvement', severity: 'info',
  title: 'Más espacio para cocina en el POS',
  message: 'El aviso de festivo ocupa una sola línea junto al título de clima. Abre el panel para ver la fecha y el nombre del festivo.',
  detail: 'La versión y el estado de actualización aparecen abajo, en el control de versiones. Toca el indicador para consultar los detalles o elegir cuándo actualizar. Requiere el POS actualizado.',
  translations: {
    en: { title: 'More room for the kitchen in POS', message: 'The holiday notice takes a single line beside the weather heading. Open the panel to see the holiday date and name.', detail: 'The version and update status appear at the bottom, in version control. Tap the indicator to see details or choose when to update. Requires the updated POS.' },
    it: { title: 'Più spazio per la cucina nel POS', message: 'L’avviso della festività occupa una sola riga accanto al titolo del meteo. Apri il pannello per vedere la data e il nome della festività.', detail: 'La versione e lo stato dell’aggiornamento appaiono in basso, nel controllo delle versioni. Tocca l’indicatore per consultare i dettagli o scegliere quando aggiornare. Richiede il POS aggiornato.' },
    fr: { title: 'Plus de place pour la cuisine dans le POS', message: 'L’avis du jour férié tient sur une ligne à côté du titre météo. Ouvrez le panneau pour voir la date et le nom du jour férié.', detail: 'La version et l’état de mise à jour apparaissent en bas, dans le contrôle des versions. Touchez l’indicateur pour consulter les détails ou choisir quand mettre à jour. Nécessite le POS mis à jour.' },
    pt: { title: 'Mais espaço para a cozinha no POS', message: 'O aviso de feriado ocupa uma só linha junto ao título da meteorologia. Abra o painel para ver a data e o nome do feriado.', detail: 'A versão e o estado da atualização aparecem em baixo, no controlo de versões. Toque no indicador para consultar os detalhes ou escolher quando atualizar. Requer o POS atualizado.' },
  },
};
// Published after POS web verification and APK 0.3.27 assignment to the three terminals.
export const posDayOutlookAnnouncementDraft = {
  id: 'pos-day-outlook-2026-10', revision: 1, category: 'improvement', severity: 'info',
  title: 'Clima y próximo festivo en cocina',
  message: 'El panel muestra hoy, mañana, pasado mañana y el próximo festivo registrado. Desde tres días antes del festivo y hasta ese día recuerda revisar inventario y anticipar compras.',
  detail: 'Si hay previsión adversa, toca el día señalado para consultar su posible impacto en cocina, campañas y reparto. El panel solo aparece en cocina y los avisos son informativos. El calendario disponible no incluye festivos municipales. Requiere el POS actualizado.',
  translations: {
    en: { title: 'Weather and next holiday in the kitchen', message: 'The panel shows today, tomorrow, the day after and the next recorded public holiday. From three days before the holiday through the day itself, it reminds you to review stock and plan purchases.', detail: 'When adverse weather is forecast, tap the marked day to see its possible impact on kitchen preparation, campaigns and deliveries. The panel appears only in the kitchen and alerts are informational. The available calendar excludes municipal holidays. Requires the updated POS.' },
    it: { title: 'Meteo e prossima festività in cucina', message: 'Il pannello mostra oggi, domani, dopodomani e la prossima festività registrata. Da tre giorni prima fino al giorno della festività ricorda di controllare le scorte e pianificare gli acquisti.', detail: 'In caso di previsioni avverse, tocca il giorno evidenziato per consultarne il possibile impatto su cucina, campagne e consegne. Il pannello appare solo in cucina e gli avvisi sono informativi. Il calendario disponibile non include le festività comunali. Richiede il POS aggiornato.' },
    fr: { title: 'Météo et prochain jour férié en cuisine', message: 'Le panneau affiche aujourd’hui, demain, après-demain et le prochain jour férié enregistré. De trois jours avant jusqu’au jour férié inclus, il rappelle de vérifier les stocks et d’anticiper les achats.', detail: 'En cas de prévisions défavorables, touchez le jour signalé pour consulter les effets possibles sur la cuisine, les campagnes et les livraisons. Le panneau apparaît uniquement en cuisine et les alertes sont informatives. Le calendrier disponible exclut les jours fériés municipaux. Nécessite le POS mis à jour.' },
    pt: { title: 'Meteorologia e próximo feriado na cozinha', message: 'O painel mostra hoje, amanhã, depois de amanhã e o próximo feriado registado. Desde três dias antes até ao próprio feriado, lembra que deve rever o inventário e antecipar compras.', detail: 'Se houver previsão adversa, toque no dia assinalado para consultar o possível impacto na cozinha, nas campanhas e nas entregas. O painel aparece apenas na cozinha e os avisos são informativos. O calendário disponível não inclui feriados municipais. Requer o POS atualizado.' },
  },
};
// Activate in the feed only after both the mode endpoint and storefront UI are deployed.
export const storefrontModesAnnouncementDraft = {
  id: 'storefront-modes-2026-10', revision: 1, category: 'improvement', severity: 'info',
  title: 'Elige el modo de tu tienda',
  message: 'Personalización ofrece tres modos: Claro, Oscuro y Sepia. Elige una vista previa y pulsa Aplicar modo para cambiar el aspecto de la carta.',
  detail: 'La elección se aplica a las tiendas del restaurante y puedes cambiarla cuando quieras. Se conservan productos, fotos y funciones. Los cupones, reservas, repetición de pedidos, Boost, programación y armado rápido adaptan sus fondos y textos a cada modo. El botón R conserva siempre el mismo diseño. Sustituye la antigua galería de botones; el modo oscuro no se activa automáticamente.',
  translations: {
    en: { title: 'Choose your store mode', message: 'Personalization offers three modes: Light, Dark and Sepia. Select a preview and press Apply mode to change the menu appearance.', detail: 'Your choice applies to the restaurant’s stores and can be changed at any time. Products, photos and features are preserved. Coupons, reservations, repeat orders, Boost, scheduling and quick assembly adapt their surfaces and text to each mode. The R button keeps the same design in every mode. This replaces the old button gallery; dark mode is not enabled automatically.' },
    it: { title: 'Scegli la modalità del tuo negozio', message: 'Personalizzazione offre tre modalità: Chiara, Scura e Seppia. Seleziona un’anteprima e premi Applica modalità per cambiare l’aspetto del menu.', detail: 'La scelta si applica ai punti vendita del ristorante e può essere cambiata in qualsiasi momento. Prodotti, foto e funzioni vengono mantenuti. Coupon, prenotazioni, ripetizione degli ordini, Boost, programmazione e composizione rapida adattano sfondi e testi a ogni modalità. Il pulsante R mantiene sempre lo stesso design. Sostituisce la vecchia galleria dei pulsanti; la modalità scura non si attiva automaticamente.' },
    fr: { title: 'Choisissez le mode de votre boutique', message: 'Personnalisation propose trois modes : Clair, Sombre et Sépia. Sélectionnez un aperçu et appuyez sur Appliquer le mode pour modifier l’apparence de la carte.', detail: 'Votre choix s’applique aux boutiques du restaurant et peut être modifié à tout moment. Produits, photos et fonctions sont conservés. Les coupons, réservations, commandes répétées, Boost, programmation et composition rapide adaptent leurs fonds et textes à chaque mode. Le bouton R conserve toujours le même design. Cela remplace l’ancienne galerie de boutons ; le mode sombre ne s’active pas automatiquement.' },
    pt: { title: 'Escolha o modo da sua loja', message: 'Personalização oferece três modos: Claro, Escuro e Sépia. Selecione uma pré-visualização e prima Aplicar modo para alterar o aspeto da ementa.', detail: 'A escolha aplica-se às lojas do restaurante e pode ser alterada a qualquer momento. Produtos, fotografias e funções são mantidos. Cupões, reservas, repetição de pedidos, Boost, agendamento e montagem rápida adaptam os fundos e textos a cada modo. O botão R mantém sempre o mesmo desenho. Substitui a antiga galeria de botões; o modo escuro não é ativado automaticamente.' },
  },
};
// Backend verified and POS 0.3.25 assigned to all three authorized terminals.
export const posProductInventoryAnnouncementDraft = {
  id: 'pos-product-inventory-2026-10', revision: 1, category: 'improvement', severity: 'info',
  title: 'Ingredientes y productos en el inventario del POS',
  message: 'Busca ingredientes o productos en el mismo inventario y cambia su estado con Activo/Inactivo. Puedes retirar temporalmente bebidas, nuggets o postres sin modificar sus ingredientes.',
  detail: 'El cambio afecta solo a la tienda del POS. Reactivar un plato no reactiva ingredientes agotados: si falta alguno, se indica junto al producto. Requiere la nueva versión del POS.',
  translations: {
    en: { title: 'Ingredients and products in POS inventory', message: 'Search ingredients or products in the same inventory and switch them on or off. Temporarily disable drinks, nuggets or desserts without changing their ingredients.', detail: 'Changes apply only to the POS store. Reactivating a dish does not restore exhausted ingredients: missing ingredients are shown beside the product. Requires the new POS version.' },
    it: { title: 'Ingredienti e prodotti nell’inventario del POS', message: 'Cerca ingredienti o prodotti nello stesso inventario e attivali o disattivali. Puoi disattivare temporaneamente bevande, nuggets o dolci senza modificarne gli ingredienti.', detail: 'La modifica riguarda solo il punto vendita del POS. Riattivare un piatto non riattiva gli ingredienti esauriti: quelli mancanti sono indicati accanto al prodotto. Richiede la nuova versione del POS.' },
    fr: { title: 'Ingrédients et produits dans l’inventaire du POS', message: 'Recherchez des ingrédients ou des produits dans le même inventaire et activez-les ou désactivez-les. Retirez temporairement boissons, nuggets ou desserts sans modifier leurs ingrédients.', detail: 'La modification concerne uniquement le point de vente du POS. Réactiver un plat ne réactive pas les ingrédients épuisés : les ingrédients manquants sont indiqués à côté du produit. Nécessite la nouvelle version du POS.' },
    pt: { title: 'Ingredientes e produtos no inventário do POS', message: 'Pesquise ingredientes ou produtos no mesmo inventário e ative-os ou desative-os. Pode desativar temporariamente bebidas, nuggets ou sobremesas sem alterar os ingredientes.', detail: 'A alteração afeta apenas a loja do POS. Reativar um prato não reativa ingredientes esgotados: os ingredientes em falta aparecem junto ao produto. Requer a nova versão do POS.' },
  },
};
export { foodPackagesAnnouncementDraft } from './foodPackagesAnnouncement.js';
// Published after storefront a3f2b0d and backend 221944c were verified on 20 October 2026.
export const checkoutModeConfirmationAnnouncementDraft = {
  id: 'checkout-mode-confirmation-2026-10', revision: 1, category: 'improvement', severity: 'info',
  title: 'Entrega o recogida, visible antes de pagar',
  message: 'El checkout destaca la modalidad y su dirección antes de elegir el pago. El cliente puede pulsar Cambiar modalidad y volver con su carrito para revisar el total actualizado.',
  translations: {
    en: { title: 'Delivery or pickup, visible before payment', message: 'Checkout highlights the order mode and its address before payment selection. Customers can select Change order mode and return with their cart to review the updated total.' },
    it: { title: 'Consegna o ritiro, visibili prima del pagamento', message: 'Il checkout evidenzia la modalità e il relativo indirizzo prima della scelta del pagamento. Il cliente può cambiare modalità e tornare con il carrello per verificare il totale aggiornato.' },
    fr: { title: 'Livraison ou retrait, visibles avant de payer', message: 'Le checkout met en évidence le mode de commande et son adresse avant le choix du paiement. Le client peut changer de mode et retrouver son panier pour vérifier le total actualisé.' },
    pt: { title: 'Entrega ou recolha, visíveis antes de pagar', message: 'O checkout destaca a modalidade e a respetiva morada antes da escolha do pagamento. O cliente pode mudar de modalidade e voltar com o carrinho para rever o total atualizado.' },
  },
};
export { pizzaSauceLayersAnnouncementDraft } from './pizzaSpatialAnnouncement.js';
// Storefront 7880a0f deployed and the compact header verified on 14 October 2026.
export const compactCouponGalleryAnnouncementDraft = {
  id: 'compact-coupon-gallery-2026-10', revision: 1, category: 'improvement', severity: 'info',
  title: 'Más espacio para los cupones',
  message: 'La galería de cupones muestra el nombre del negocio sin logo en la cabecera, dejando más espacio vertical para explorar los cupones, especialmente en el móvil.',
  translations: {
    en: { title: 'More room for coupons', message: 'The coupon gallery shows the business name without a logo in the header, leaving more vertical space to browse coupons, especially on mobile.' },
    it: { title: 'Più spazio per i coupon', message: 'La galleria dei coupon mostra il nome del locale senza logo nell’intestazione, lasciando più spazio verticale per esplorare i coupon, soprattutto sul cellulare.' },
    fr: { title: 'Plus de place pour les coupons', message: 'La galerie de coupons affiche le nom du commerce sans logo dans l’en-tête, laissant plus d’espace vertical pour parcourir les coupons, surtout sur mobile.' },
    pt: { title: 'Mais espaço para os cupões', message: 'A galeria de cupões mostra o nome do negócio sem logótipo no cabeçalho, deixando mais espaço vertical para explorar os cupões, sobretudo no telemóvel.' },
  },
};

// Published after the user-authorized deployment and production verification of the landing.
export const landingProductHeroAnnouncementDraft = {
  "id": "landing-real-product-hero-2026-10",
  "revision": 1,
  "category": "improvement",
  "severity": "info",
  "title": "Volta muestra su producto en portada",
  "message": "La portada combina una laptop con el backoffice y un móvil con el Storefront real, conservando los textos y botones comerciales.",
  "detail": "La composición se adapta a escritorio, tablet y móvil. Las capturas muestran el inventario de la demo y la carta pública de MyCrushPizza, sin añadir métricas comerciales. Recupera dos engranajes de fondo con giro lento; se desactivan en móvil y respetan el movimiento reducido. Las modalidades de incorporación tienen tarjetas más claras, el footer recupera THE PIZZA SALE ENGINE y la pizza original gira suavemente junto a los engranajes.",
  "translations": {
    "en": {
      "title": "Volta shows its product on the homepage",
      "message": "The homepage combines a laptop displaying the backoffice with a phone showing the real Storefront, preserving the commercial copy and buttons.",
      "detail": "The composition adapts to desktop, tablet and mobile. Screenshots show the demo inventory and the public MyCrushPizza menu without adding business metrics. Two slow background gears return; they are disabled on mobile and respect reduced motion. Onboarding options have clearer cards, the footer brings back THE PIZZA SALE ENGINE, and the original pizza rotates gently beside the gears."
    },
    "it": {
      "title": "Volta mostra il prodotto in homepage",
      "message": "La homepage combina un laptop con il backoffice e un telefono con lo Storefront reale, mantenendo testi e pulsanti commerciali.",
      "detail": "La composizione si adatta a desktop, tablet e mobile. Le schermate mostrano l’inventario della demo e il menu pubblico di MyCrushPizza senza aggiungere metriche commerciali. Tornano due ingranaggi di sfondo a rotazione lenta; sono disattivati su mobile e rispettano il movimento ridotto. Le modalità di adesione hanno schede più chiare, il footer riprende THE PIZZA SALE ENGINE e la pizza originale ruota lentamente accanto agli ingranaggi."
    },
    "fr": {
      "title": "Volta présente son produit en page d’accueil",
      "message": "La page d’accueil associe un ordinateur affichant le backoffice et un téléphone montrant le véritable Storefront, en conservant les textes et boutons commerciaux.",
      "detail": "La composition s’adapte aux ordinateurs, tablettes et mobiles. Les captures montrent l’inventaire de démonstration et la carte publique de MyCrushPizza sans ajouter de mesures commerciales. Deux engrenages de fond tournent lentement ; ils sont désactivés sur mobile et respectent la réduction des animations. Les formules d’adhésion ont des cartes plus lisibles, le pied de page retrouve THE PIZZA SALE ENGINE et la pizza d’origine tourne doucement à côté des engrenages."
    },
    "pt": {
      "title": "A Volta mostra o produto na página inicial",
      "message": "A página inicial combina um portátil com o backoffice e um telemóvel com o Storefront real, mantendo os textos e botões comerciais.",
      "detail": "A composição adapta-se a computador, tablet e telemóvel. As capturas mostram o inventário da demonstração e o menu público da MyCrushPizza sem adicionar métricas comerciais. Regressam duas engrenagens de fundo com rotação lenta; ficam desativadas no telemóvel e respeitam o movimento reduzido. As modalidades de adesão têm cartões mais claros, o rodapé recupera THE PIZZA SALE ENGINE e a pizza original gira suavemente junto às engrenagens."
    }
  }
};
export const qrSmsConfirmationAnnouncement = {
  "id": "qr-sms-confirmation-2026-10",
  "revision": 1,
  "category": "improvement",
  "severity": "info",
  "publishedAt": "2026-10-09T10:01:37.198790Z",
  "expiresAt": "2027-01-09T23:59:59.000Z",
  "title": "Estado del SMS más claro",
  "message": "La confirmación del QR de envío gratis muestra texto gris oscuro sobre fondo claro y distingue un SMS en camino de una solicitud anterior.",
  "detail": "Repetir la solicitud no envía otro SMS. Si el envío falla, la pantalla lo indica y pide contactar con la pizzería.",
  "translations": {
    "en": {
      "title": "Clearer SMS status",
      "message": "The free-delivery QR confirmation uses dark grey text on a light background and distinguishes an SMS on its way from a previous request.",
      "detail": "Repeating the request does not send another SMS. If sending fails, the page says so and asks the customer to contact the pizzeria."
    },
    "it": {
      "title": "Stato SMS più chiaro",
      "message": "La conferma del QR di consegna gratuita usa testo grigio scuro su sfondo chiaro e distingue un SMS in arrivo da una richiesta precedente.",
      "detail": "Ripetere la richiesta non invia un altro SMS. Se l’invio fallisce, la pagina lo indica e invita a contattare la pizzeria."
    },
    "fr": {
      "title": "Un statut SMS plus clair",
      "message": "La confirmation du QR de livraison offerte utilise un texte gris foncé sur fond clair et distingue un SMS en cours de livraison d’une demande précédente.",
      "detail": "Répéter la demande n’envoie pas un autre SMS. En cas d’échec, la page l’indique et invite à contacter la pizzeria."
    },
    "pt": {
      "title": "Estado do SMS mais claro",
      "message": "A confirmação do QR de entrega grátis usa texto cinzento escuro sobre fundo claro e distingue um SMS a caminho de um pedido anterior.",
      "detail": "Repetir o pedido não envia outro SMS. Se o envio falhar, a página indica-o e pede para contactar a pizzaria."
    }
  }
};
export const qrSingleSmsAnnouncement = {
  "id": "qr-short-codes-single-sms-2026-10",
  "revision": 1,
  "category": "improvement",
  "severity": "info",
  "publishedAt": "2026-10-09T09:23:46.011029Z",
  "expiresAt": "2027-01-09T23:59:59.000Z",
  "title": "Cupones compactos y un único SMS",
  "message": "Los nuevos cupones de envío gratis por QR tienen códigos de 16 caracteres. Al solicitarlo, el modal se cierra y aparece una confirmación, sin botón de reenvío.",
  "detail": "Se realiza un único intento de SMS por teléfono y campaña, incluso si se repite la solicitud. Los cupones ya enviados siguen siendo válidos. Si el envío falla, el beneficio y el cliente quedan guardados para su revisión por la pizzería.",
  "translations": {
    "en": {
      "title": "Compact coupons and a single SMS",
      "message": "New QR free-delivery coupons have 16-character codes. After the request, the modal closes and a confirmation appears without a resend button.",
      "detail": "Only one SMS attempt is made per phone and campaign, even if the request is repeated. Previously sent coupons remain valid. If sending fails, the benefit and customer stay saved for the pizzeria to review."
    },
    "it": {
      "title": "Coupon compatti e un solo SMS",
      "message": "I nuovi coupon di consegna gratuita tramite QR hanno codici di 16 caratteri. Dopo la richiesta, il modulo si chiude e appare una conferma senza pulsante di reinvio.",
      "detail": "È previsto un solo tentativo SMS per telefono e campagna, anche ripetendo la richiesta. I coupon già inviati restano validi. Se l’invio fallisce, il beneficio e il cliente restano salvati per la verifica della pizzeria."
    },
    "fr": {
      "title": "Des coupons courts et un seul SMS",
      "message": "Les nouveaux coupons de livraison offerte par QR ont des codes de 16 caractères. Après la demande, la fenêtre se ferme et une confirmation apparaît sans bouton de renvoi.",
      "detail": "Une seule tentative de SMS est effectuée par téléphone et campagne, même si la demande est répétée. Les coupons déjà envoyés restent valables. En cas d’échec, l’avantage et le client restent enregistrés pour vérification par la pizzeria."
    },
    "pt": {
      "title": "Cupões compactos e um único SMS",
      "message": "Os novos cupões de entrega grátis por QR têm códigos de 16 caracteres. Após o pedido, a janela fecha e aparece uma confirmação sem botão de reenvio.",
      "detail": "É feita uma única tentativa de SMS por telefone e campanha, mesmo repetindo o pedido. Os cupões já enviados continuam válidos. Se o envio falhar, o benefício e o cliente ficam guardados para revisão pela pizzaria."
    }
  }
};
// Add a user-facing note in the same change that delivers a feature.
export const qrCustomerMetricsAnnouncement = {
  id: 'qr-customer-metrics-2026-10', revision: 1, category: 'improvement', severity: 'info',
  publishedAt: '2026-10-09T09:05:00.000Z', expiresAt: '2027-01-09T23:59:59.000Z',
  title: 'Resultados claros para tus tokens QR',
  message: 'Los tokens de envío gratis muestran escaneos/visitas y clientes nuevos incorporados. En Ver detalle puedes consultar clientes existentes, SMS y cupones utilizados.',
  detail: 'Al solicitar el cupón se busca el teléfono en tu base de clientes: si existe, se reutiliza su ficha; si es nuevo, se guarda antes de enviar el SMS. Un fallo de envío no elimina el alta. Las visitas repetidas no son personas únicas.',
  translations: {
    en: { title: 'Clear results for your QR tokens', message: 'Free-delivery tokens show scans/visits and newly added customers. View details lists existing customers, SMS and used coupons.', detail: 'When a coupon is requested, the phone number is checked against your customers: an existing record is reused; a new one is saved before sending the SMS. A delivery failure does not remove the customer. Repeat visits are not unique people.' },
    it: { title: 'Risultati chiari per i tuoi token QR', message: 'I token di consegna gratuita mostrano scansioni/visite e nuovi clienti registrati. Nei dettagli trovi clienti esistenti, SMS e coupon utilizzati.', detail: 'Alla richiesta del coupon si cerca il telefono nella tua base clienti: una scheda esistente viene riutilizzata; una nuova viene salvata prima dell’SMS. Un errore di invio non elimina il cliente. Le visite ripetute non sono persone uniche.' },
    fr: { title: 'Des résultats clairs pour vos tokens QR', message: 'Les tokens de livraison offerte affichent les scans/visites et les nouveaux clients enregistrés. Les détails présentent les clients existants, les SMS et les coupons utilisés.', detail: 'Lors de la demande, le téléphone est recherché dans votre base clients : la fiche existante est réutilisée, ou une nouvelle est enregistrée avant l’envoi du SMS. Un échec d’envoi ne supprime pas le client. Les visites répétées ne sont pas des personnes uniques.' },
    pt: { title: 'Resultados claros para os seus tokens QR', message: 'Os tokens de entrega grátis mostram leituras/visitas e novos clientes registados. Nos detalhes encontra clientes existentes, SMS e cupões utilizados.', detail: 'Ao pedir o cupão, o telefone é procurado na sua base de clientes: reutiliza-se o registo existente ou guarda-se um novo antes de enviar o SMS. Uma falha no envio não elimina o cliente. Visitas repetidas não são pessoas únicas.' },
  },
};
// Draft: enable only after the QR claim migration and both applications are deployed.
export const qrDeliveryClaimAnnouncementDraft = {
  id: 'qr-delivery-sms-2026-10', revision: 1, category: 'improvement', severity: 'info',
  title: 'Tokens QR con envío gratis por SMS',
  message: 'En Tokens QR puedes elegir Envío gratis. El cliente introduce nombre y teléfono y recibe un cupón individual por SMS, con 15, 20 o 30 días de validez desde la reclamación.',
  detail: 'El QR es reutilizable. Cada teléfono recibe un beneficio por campaña; recuperarlo no renueva su caducidad. Detener el QR conserva los cupones ya entregados. Activa el envío de cupones y revisa tu saldo SMS. Los tokens de descuento fijo mantienen su funcionamiento.',
  translations: {
    en: { title: 'QR tokens with free delivery by SMS', message: 'In QR Tokens, choose Free delivery. Customers enter their name and phone number and receive an individual coupon by SMS, valid for 15, 20 or 30 days from the claim.', detail: 'The QR is reusable. Each phone receives one benefit per campaign; recovery does not extend expiry. Stopping the QR preserves issued coupons. Enable coupon messaging and check your SMS balance. Fixed-discount tokens keep their existing behavior.' },
    it: { title: 'Token QR con consegna gratuita via SMS', message: 'In Token QR puoi scegliere Consegna gratuita. Il cliente inserisce nome e telefono e riceve un coupon individuale via SMS, valido per 15, 20 o 30 giorni dalla richiesta.', detail: 'Il QR è riutilizzabile. Ogni telefono riceve un beneficio per campagna; recuperarlo non rinnova la scadenza. Fermare il QR conserva i coupon già emessi. Attiva l’invio dei coupon e verifica il saldo SMS. I token con sconto fisso mantengono il funzionamento attuale.' },
    fr: { title: 'Tokens QR avec livraison offerte par SMS', message: 'Dans Tokens QR, choisissez Livraison offerte. Le client renseigne son nom et son téléphone et reçoit un coupon individuel par SMS, valable 15, 20 ou 30 jours à compter de la demande.', detail: 'Le QR est réutilisable. Chaque téléphone reçoit un avantage par campagne ; le récupérer ne prolonge pas sa validité. Arrêter le QR préserve les coupons émis. Activez l’envoi des coupons et vérifiez le solde SMS. Les tokens de réduction fixe restent inchangés.' },
    pt: { title: 'Tokens QR com entrega grátis por SMS', message: 'Em Tokens QR, escolha Entrega grátis. O cliente indica nome e telefone e recebe um cupão individual por SMS, válido durante 15, 20 ou 30 dias após o pedido.', detail: 'O QR é reutilizável. Cada telefone recebe um benefício por campanha; recuperá-lo não prolonga a validade. Parar o QR preserva os cupões emitidos. Ative o envio de cupões e verifique o saldo SMS. Os tokens de desconto fixo mantêm o funcionamento atual.' },
  },
};
// Draft: publish only after the landing and demo workflow are deployed together.
export const directSalesPositioningAnnouncementDraft = {
  id: 'direct-sales-demo-2026-10', revision: 1, category: 'improvement', severity: 'info',
  title: 'Venta directa y demostraciones más claras',
  message: 'La presentación de Volta explica cómo el motor, las promociones y los datos de clientes ayudan a desarrollar la venta directa. Solicitar una demostración no inicia el alta ni pide documentos o pagos.',
  detail: 'Las consultas se identifican como Demo en Global Manager. El equipo puede registrar el seguimiento e invitar al alta cuando la pizzería solicite continuar. Se conservan las condiciones de los expedientes anteriores.',
  translations: {
    en: { title: 'Clearer direct sales and demonstrations', message: 'Volta explains how its sales engine, promotions and customer data help develop direct sales. Requesting a demonstration does not start onboarding or request documents or payment.', detail: 'Inquiries appear as Demo in Global Manager. The team can record follow-up and invite the pizzeria to onboard when it asks to continue. Existing applications retain their terms.' },
    it: { title: 'Vendite dirette e dimostrazioni più chiare', message: 'Volta spiega come il motore di vendita, le promozioni e i dati dei clienti aiutano a sviluppare le vendite dirette. Richiedere una dimostrazione non avvia l’attivazione e non richiede documenti o pagamenti.', detail: 'Le richieste appaiono come Demo in Global Manager. Il team può registrare i contatti e invitare la pizzeria all’attivazione quando chiede di proseguire. Le pratiche esistenti mantengono le proprie condizioni.' },
    fr: { title: 'Ventes directes et démonstrations plus claires', message: 'Volta explique comment son moteur de vente, les promotions et les données clients aident à développer les ventes directes. Demander une démonstration ne lance pas l’inscription et ne demande ni documents ni paiement.', detail: 'Les demandes apparaissent comme Demo dans Global Manager. L’équipe peut suivre les contacts et inviter la pizzeria à s’inscrire lorsqu’elle souhaite continuer. Les dossiers existants conservent leurs conditions.' },
    pt: { title: 'Vendas diretas e demonstrações mais claras', message: 'A Volta explica como o motor de vendas, as promoções e os dados dos clientes ajudam a desenvolver as vendas diretas. Pedir uma demonstração não inicia a adesão nem pede documentos ou pagamentos.', detail: 'Os pedidos aparecem como Demo no Global Manager. A equipa pode registar o acompanhamento e convidar a pizzaria a aderir quando esta quiser continuar. Os processos existentes mantêm as suas condições.' },
  },
};
// Backend, storefront and card-only checkout verified in production on 7 October 2026.
export const onboardingPresentationAnnouncementDraft = {
  id: 'onboarding-presentation-card-2026-10', revision: 1, category: 'improvement', severity: 'info',
  title: 'Alta más clara y pago directo con tarjeta',
  message: 'El correo distingue las modalidades por color e incluye Continuar a la fase 2. Los nuevos contratos muestran un número de referencia en el documento, el correo y la descarga. El pago inicial abre tarjeta sin iniciar sesión en Link; vuelve al alta y pulsa Pagar para renovar un enlace pendiente anterior.',
  detail: 'Los contratos firmados conservan su documento original. Los pagos confirmados o en procesamiento no se sustituyen.',
  translations: {
    en: { title: 'Clearer onboarding and direct card payment', message: 'The email uses different colors for payment options and includes Continue to phase 2. New contracts show a reference number in the document, email and download. Initial payment opens card checkout without a Link login; return to onboarding and click Pay to refresh an older pending link.', detail: 'Signed contracts retain their original document. Confirmed or processing payments are not replaced.' },
    it: { title: 'Adesione più chiara e pagamento diretto con carta', message: 'L’email distingue le modalità con colori diversi e include Continua alla fase 2. I nuovi contratti mostrano un numero di riferimento nel documento, nell’email e nel download. Il pagamento iniziale apre la carta senza accesso a Link; torna alla richiesta e premi Paga per rinnovare un vecchio link in sospeso.', detail: 'I contratti firmati conservano il documento originale. I pagamenti confermati o in elaborazione non vengono sostituiti.' },
    fr: { title: 'Inscription plus claire et paiement direct par carte', message: 'L’e-mail distingue les modes de paiement par couleur et inclut Continuer vers la phase 2. Les nouveaux contrats affichent un numéro de référence dans le document, l’e-mail et le téléchargement. Le paiement initial ouvre la carte sans connexion à Link ; revenez à l’inscription et cliquez sur Payer pour renouveler un ancien lien en attente.', detail: 'Les contrats signés conservent leur document original. Les paiements confirmés ou en cours ne sont pas remplacés.' },
    pt: { title: 'Adesão mais clara e pagamento direto por cartão', message: 'O email distingue as modalidades por cor e inclui Continuar para a fase 2. Os novos contratos mostram uma referência no documento, no email e na descarga. O pagamento inicial abre o cartão sem iniciar sessão no Link; volte à adesão e prima Pagar para renovar um link antigo pendente.', detail: 'Os contratos assinados conservam o documento original. Os pagamentos confirmados ou em processamento não são substituídos.' },
  },
};
// Both services and production tariff revision 5 verified on 7 October 2026.
export const onboardingFinancedRentalAnnouncementDraft = {
  id: 'onboarding-commercial-2026-10', revision: 3, category: 'improvement', severity: 'info',
  title: 'Renting hasta 12 cuotas, con el plazo que elijas',
  message: 'Las nuevas altas permiten elegir hasta 12 cuotas, con un 1 % mensual sobre el saldo pendiente. La primera se paga después de firmar y antes de activar; las siguientes, mensualmente desde la entrega operativa. Revisa el calendario y el total en el formulario y el contrato.',
  detail: 'Sin comisiones ni intereses durante la espera de entrega. La última cuota ajusta los céntimos. Las solicitudes y contratos anteriores conservan sus condiciones.',
  translations: {
    en: { title: 'Rental in up to 12 payments, with your chosen term', message: 'New applications offer up to 12 payments at 1% monthly interest on the outstanding balance. The first is paid after signing and before activation; the rest are monthly from operational delivery. Review the schedule and total in the form and contract.', detail: 'No fees or interest while awaiting delivery. The last payment adjusts rounding. Existing applications and contracts retain their terms.' },
    it: { title: 'Noleggio fino a 12 rate, con la durata che scegli', message: 'Le nuove richieste consentono fino a 12 rate, con interesse mensile dell’1% sul saldo residuo. La prima si paga dopo la firma e prima dell’attivazione; le successive mensilmente dalla consegna operativa. Verifica il calendario e il totale nel modulo e nel contratto.', detail: 'Nessuna commissione né interessi durante l’attesa della consegna. L’ultima rata adegua i centesimi. Le richieste e i contratti precedenti conservano le proprie condizioni.' },
    fr: { title: 'Location jusqu’à 12 mensualités, selon votre choix', message: 'Les nouvelles demandes permettent jusqu’à 12 mensualités, avec un intérêt de 1 % par mois sur le solde restant. La première est payée après signature et avant activation ; les suivantes chaque mois à compter de la livraison opérationnelle. Vérifiez l’échéancier et le total dans le formulaire et le contrat.', detail: 'Sans frais ni intérêts pendant l’attente de la livraison. La dernière mensualité ajuste les centimes. Les demandes et contrats précédents conservent leurs conditions.' },
    pt: { title: 'Renting até 12 prestações, com o prazo que escolher', message: 'As novas candidaturas permitem até 12 prestações, com juros de 1% ao mês sobre o saldo em dívida. A primeira é paga após a assinatura e antes da ativação; as restantes mensalmente desde a entrega operacional. Consulte o calendário e o total no formulário e no contrato.', detail: 'Sem comissões nem juros durante a espera de entrega. A última prestação ajusta os cêntimos. As candidaturas e contratos anteriores mantêm as suas condições.' },
  },
};
// Phase 2 email and method-prefill form deployed together on 7 October 2026.
export const onboardingSimpleEmailAnnouncementDraft = {
  id: 'onboarding-simple-email-2026-10', revision: 1, category: 'improvement', severity: 'info',
  title: 'Un correo de alta más sencillo',
  message: 'El correo de fase 2 muestra tres botones para elegir el pago del POS. Los importes y las condiciones se revisan en el formulario. Al entrar desde un botón se propone ese método, conservando cualquier elección ya guardada.',
  translations: {
    en: { title: 'A simpler onboarding email', message: 'The phase 2 email shows three buttons to choose how to pay for the POS. Amounts and terms are reviewed in the form. A button suggests its payment method while preserving any saved choice.' },
    it: { title: 'Un’email di registrazione più semplice', message: 'L’email della fase 2 mostra tre pulsanti per scegliere come pagare il POS. Importi e condizioni si consultano nel modulo. Il pulsante propone il metodo scelto conservando eventuali scelte già salvate.' },
    fr: { title: 'Un e-mail d’inscription plus simple', message: 'L’e-mail de phase 2 affiche trois boutons pour choisir le paiement du POS. Les montants et conditions sont présentés dans le formulaire. Le bouton propose son mode de paiement en conservant tout choix déjà enregistré.' },
    pt: { title: 'Um email de adesão mais simples', message: 'O email da fase 2 mostra três botões para escolher o pagamento do POS. Os valores e condições são consultados no formulário. O botão propõe o método escolhido, preservando qualquer escolha já guardada.' },
  },
};
// Draft: publish only after POS 0.3.23 is installed and printing is verified on SUNMI.
export const posPrintLayoutAnnouncementDraft = {
  id: "pos-print-layout-2026-10", revision: 1, category: "improvement", severity: "info",
  title: "Impresión sin interrumpir el ticket",
  message: "El POS muestra el resultado de impresión junto al ticket, sin abrir una ventana. Los pedidos web tienen un número corto en pantalla y en papel. Mientras imprime, el botón evita enviar el mismo trabajo dos veces; si no hay confirmación, comprueba el papel antes de repetir.",
  translations: {
    en: { title: "Printing without interrupting the ticket", message: "The POS shows the print result next to the ticket without opening a dialog. Web orders have a short number on screen and paper. While printing, the button prevents duplicate jobs; if printing is unconfirmed, check the paper before retrying." },
    it: { title: "Stampa senza interrompere il ticket", message: "Il POS mostra il risultato della stampa accanto al ticket senza aprire una finestra. Gli ordini web hanno un numero breve sullo schermo e sulla carta. Durante la stampa il pulsante evita invii duplicati; se manca la conferma, controlla la carta prima di riprovare." },
    fr: { title: "Imprimer sans interrompre le ticket", message: "Le POS affiche le résultat de l’impression à côté du ticket sans ouvrir de fenêtre. Les commandes web ont un numéro court à l’écran et sur papier. Pendant l’impression, le bouton évite les envois en double ; sans confirmation, vérifiez le papier avant de réessayer." },
    pt: { title: "Impressão sem interromper o ticket", message: "O POS mostra o resultado da impressão junto ao ticket sem abrir uma janela. Os pedidos web têm um número curto no ecrã e no papel. Durante a impressão, o botão evita envios duplicados; sem confirmação, verifica o papel antes de repetir." },
  },
};
// Draft until 0.3.20 reaches the intended terminals.
export const posDailyUpdatesAnnouncementDraft = {
  id: "pos-daily-updates-2026-10", revision: 1, category: "improvement", severity: "info",
  title: "Actualizaciones con menos interrupciones",
  message: "Volta busca versiones al abrirse y una vez al día si permanece abierta. El recordatorio aparece como máximo una vez al día. Al actualizar, programar o dejar pendiente, el cartel se cierra al guardar tu elección; una programación vigente se conserva sin volver a pedir confirmación.",
  translations: {
    en: { title: "Updates with fewer interruptions", message: "Volta checks for versions when opened and once a day if it stays open. Reminders appear at most once a day. Updating, scheduling or leaving an update pending closes the dialog once your choice is saved; an active schedule is kept without asking for confirmation again." },
    it: { title: "Aggiornamenti con meno interruzioni", message: "Volta cerca nuove versioni all’apertura e una volta al giorno se resta aperta. Il promemoria appare al massimo una volta al giorno. Aggiornare, programmare o lasciare in sospeso chiude il dialogo dopo il salvataggio della scelta; una programmazione valida viene conservata senza chiedere nuovamente conferma." },
    fr: { title: "Des mises à jour avec moins d’interruptions", message: "Volta recherche de nouvelles versions à l’ouverture et une fois par jour si elle reste ouverte. Le rappel apparaît au maximum une fois par jour. Mettre à jour, programmer ou laisser en attente ferme le dialogue après enregistrement du choix ; une programmation valide est conservée sans redemander confirmation." },
    pt: { title: "Atualizações com menos interrupções", message: "A Volta procura versões ao abrir e uma vez por dia se permanecer aberta. O lembrete aparece no máximo uma vez por dia. Atualizar, agendar ou deixar pendente fecha o diálogo após guardar a escolha; um agendamento válido é mantido sem pedir nova confirmação." },
  },
};
// Draft until 0.3.19 is available to the intended terminals.
export const posVersionNumberAnnouncementDraft = {
  id: "pos-version-number-2026-10", revision: 1, category: "improvement", severity: "info",
  title: "Una versión más fácil de identificar",
  message: "El POS muestra solo el número de versión, sin el sufijo técnico de conexión. Las actualizaciones siguen llegando por internet con conexión segura. Si la instalación te devuelve al escritorio, abre Volta desde su icono.",
  translations: {
    en: { title: "An easier version to identify", message: "The POS shows only the version number, without the technical connection suffix. Updates still arrive over a secure internet connection. If installation returns you to the home screen, open Volta from its icon." },
    it: { title: "Una versione più facile da identificare", message: "Il POS mostra solo il numero di versione, senza il suffisso tecnico della connessione. Gli aggiornamenti continuano ad arrivare tramite una connessione internet sicura. Se l’installazione ti riporta alla schermata iniziale, apri Volta dalla sua icona." },
    fr: { title: "Une version plus facile à identifier", message: "Le POS affiche uniquement le numéro de version, sans le suffixe technique de connexion. Les mises à jour continuent d’arriver par une connexion internet sécurisée. Si l’installation vous ramène à l’écran d’accueil, ouvrez Volta depuis son icône." },
    pt: { title: "Uma versão mais fácil de identificar", message: "O POS mostra apenas o número da versão, sem o sufixo técnico de ligação. As atualizações continuam a chegar por uma ligação segura à internet. Se a instalação voltar ao ecrã inicial, abra a Volta pelo seu ícone." },
  },
};
// Draft until the updated APK is distributed to the intended terminals.
export const posUpdateActionsAnnouncementDraft = {
  id: "pos-update-actions-2026-10", revision: 1, category: "improvement", severity: "info",
  title: "Un aviso de actualización más sencillo",
  message: "El cartel del POS muestra las opciones Actualizar ahora y Ahora no. Desde Ahora no puedes programar la instalación o dejarla pendiente. El terminal sigue buscando nuevas versiones automáticamente.",
  translations: {
    en: { title: "A simpler update notice", message: "The POS update dialog shows Update now and Not now. From Not now, you can schedule the installation or leave it pending. The terminal continues checking for new versions automatically." },
    it: { title: "Un avviso di aggiornamento più semplice", message: "Il dialogo del POS mostra Aggiorna ora e Non ora. Da Non ora puoi programmare l’installazione o lasciarla in sospeso. Il terminale continua a cercare nuove versioni automaticamente." },
    fr: { title: "Un avis de mise à jour plus simple", message: "Le dialogue du POS affiche Mettre à jour maintenant et Pas maintenant. Depuis Pas maintenant, vous pouvez programmer l’installation ou la laisser en attente. Le terminal continue de rechercher automatiquement de nouvelles versions." },
    pt: { title: "Um aviso de atualização mais simples", message: "O diálogo do POS mostra Atualizar agora e Agora não. Em Agora não, pode agendar a instalação ou deixá-la pendente. O terminal continua a procurar novas versões automaticamente." },
  },
};
// Draft until the permanent service and a migrated terminal are verified together.
export const posPermanentUpdatesAnnouncementDraft = {
  id: "pos-permanent-updates-2026-10", revision: 1, category: "improvement", severity: "info",
  title: "Actualizaciones del POS por internet",
  message: "El terminal consulta el servicio permanente de Volta y avisa cuando tiene una nueva versión asignada. Revisa sus novedades y elige cuándo instalarla; las siguientes actualizaciones no necesitan cable USB.",
  detail: "La comprobación se realiza con Volta abierto. Los terminales de prueba anteriores necesitan una primera migración al canal permanente. La aplicación se reinicia durante la instalación y conserva sus datos.",
  translations: {
    en: { title: "POS updates over the internet", message: "The terminal checks Volta’s permanent service and notifies you when a new version is assigned. Read its release notes and choose when to install; subsequent updates do not need a USB cable.", detail: "Checks run while Volta is open. Earlier test terminals need an initial migration to the permanent channel. The app restarts during installation and keeps its data." },
    it: { title: "Aggiornamenti POS via internet", message: "Il terminale consulta il servizio permanente di Volta e segnala le nuove versioni assegnate. Leggi le novità e scegli quando installare; gli aggiornamenti successivi non richiedono un cavo USB.", detail: "I controlli avvengono con Volta aperto. I terminali di prova precedenti richiedono una migrazione iniziale al canale permanente. L’app si riavvia durante l’installazione e conserva i dati." },
    fr: { title: "Mises à jour du POS par internet", message: "Le terminal consulte le service permanent de Volta et signale toute nouvelle version qui lui est attribuée. Consultez les nouveautés et choisissez quand l’installer ; les mises à jour suivantes ne nécessitent pas de câble USB.", detail: "Les vérifications ont lieu lorsque Volta est ouvert. Les anciens terminaux de test nécessitent une migration initiale vers le canal permanent. L’application redémarre pendant l’installation et conserve ses données." },
    pt: { title: "Atualizações do POS pela internet", message: "O terminal consulta o serviço permanente da Volta e avisa quando lhe é atribuída uma nova versão. Leia as novidades e escolha quando instalar; as atualizações seguintes não precisam de cabo USB.", detail: "As verificações ocorrem com a Volta aberta. Os terminais de teste anteriores precisam de uma migração inicial para o canal permanente. A aplicação reinicia durante a instalação e conserva os dados." },
  },
};
// Draft: publish with the APK that displays its installed version in the footer.
export const posVersionFooterAnnouncementDraft = {
  id: "pos-version-footer-2026-10", revision: 1, category: "improvement", severity: "info",
  title: "La versión de tu POS, a la vista",
  message: "El pie del terminal muestra la versión realmente instalada. Puedes comprobar de un vistazo qué versión tienes después de actualizar.",
  translations: {
    en: { title: "Your POS version at a glance", message: "The terminal footer shows the version actually installed. You can check your version at a glance after updating." },
    it: { title: "La versione del tuo POS, sempre visibile", message: "Il piè di pagina del terminale mostra la versione effettivamente installata. Dopo un aggiornamento puoi controllarla a colpo d’occhio." },
    fr: { title: "La version de votre POS en un coup d’œil", message: "Le pied de page du terminal affiche la version réellement installée. Vous pouvez la vérifier en un coup d’œil après une mise à jour." },
    pt: { title: "A versão do seu POS à vista", message: "O rodapé do terminal mostra a versão realmente instalada. Pode verificar a sua versão de relance após atualizar." },
  },
};
// Draft: keep outside the feed until the update channel is available to recipients.
export const posUpdatesAnnouncementDraft = {
  id: "pos-updates-2026-10", revision: 1, category: "improvement", severity: "info",
  title: "Actualizaciones del terminal Volta POS",
  message: "El POS avisa cuando hay una actualización y permite leer sus novedades. Puedes actualizar ahora, elegir fecha y hora o dejarla pendiente. Tu elección se conserva; si no se cumplen las condiciones en el plazo elegido, la actualización queda pendiente sin interrumpir el servicio.",
  translations: {
    en: { title: "Volta POS terminal updates", message: "The POS notifies you when an update is available and lets you read its release notes. You can update now, choose a date and time or leave it pending. Your choice is saved; if conditions are not met within the selected window, the update remains pending without interrupting service." },
    it: { title: "Aggiornamenti del terminale Volta POS", message: "Il POS segnala gli aggiornamenti disponibili e consente di leggerne le novità. Puoi aggiornare subito, scegliere data e ora o lasciare l’aggiornamento in sospeso. La scelta viene salvata; se le condizioni non sono soddisfatte nel periodo scelto, l’aggiornamento resta in sospeso senza interrompere il servizio." },
    fr: { title: "Mises à jour du terminal Volta POS", message: "Le POS signale les mises à jour disponibles et permet de lire leurs nouveautés. Vous pouvez mettre à jour maintenant, choisir une date et une heure ou laisser la mise à jour en attente. Votre choix est conservé ; si les conditions ne sont pas réunies dans le délai choisi, elle reste en attente sans interrompre le service." },
    pt: { title: "Atualizações do terminal Volta POS", message: "O POS avisa quando existe uma atualização e permite ler as novidades. Pode atualizar agora, escolher uma data e hora ou deixar pendente. A escolha fica guardada; se as condições não forem cumpridas no prazo escolhido, a atualização fica pendente sem interromper o serviço." },
  },
};
// Draft: publish only when APK 0.3.12 or later is distributed to the recipients.
export const posInitialEnrollmentAnnouncementDraft = {
  id: "pos-initial-enrollment-2026-10", revision: 1,
  category: "improvement", severity: "info",
  title: "Registro inicial de nuevos terminales POS",
  message: "Al abrir Volta en un terminal nuevo, introduce el código de alta proporcionado por Volta. Una vez autorizado el equipo, accede a tu tienda con su usuario y PIN POS.",
  translations: {
    en: { title: "Initial registration of new POS terminals", message: "When opening Volta on a new terminal, enter the enrollment code provided by Volta. Once the device is authorized, sign in to your store using its username and POS PIN." },
    it: { title: "Registrazione iniziale dei nuovi terminali POS", message: "Quando apri Volta su un nuovo terminale, inserisci il codice di registrazione fornito da Volta. Dopo l’autorizzazione del dispositivo, accedi al tuo negozio con il suo nome utente e PIN POS." },
    fr: { title: "Enregistrement initial des nouveaux terminaux POS", message: "À l’ouverture de Volta sur un nouveau terminal, saisissez le code d’enregistrement fourni par Volta. Une fois l’appareil autorisé, connectez-vous à votre boutique avec son identifiant et son code PIN POS." },
    pt: { title: "Registo inicial de novos terminais POS", message: "Ao abrir a Volta num novo terminal, introduza o código de registo fornecido pela Volta. Após a autorização do equipamento, aceda à sua loja com o respetivo utilizador e PIN POS." },
  },
};
// Keep IDs stable; increase revision only when users need to read the note again.
// Draft: add to backofficeAnnouncements and set publication dates only after the
// matching storefront is available. This export alone does not enter the feed.
export const conciseClearanceBannerAnnouncementDraft = {
  id: "concise-clearance-banner-2026-10", revision: 1,
  category: "improvement", severity: "info",
  title: "Liquidación más clara en la ficha",
  message: "El aviso de liquidación se resume en recogida sin pedido mínimo, tiempo restante y unidades disponibles para añadir. Tus clientes pueden consultar lo esencial de un vistazo; las condiciones de compra se mantienen.",
  translations: {
    en: { title: "Clearer clearance product details", message: "The clearance notice now summarises pickup with no minimum order, time remaining and units available to add. Customers can see the essentials at a glance; purchase conditions remain unchanged." },
    it: { title: "Liquidazione più chiara nella scheda", message: "L’avviso di liquidazione riassume ritiro senza ordine minimo, tempo rimanente e unità disponibili da aggiungere. I clienti possono vedere subito le informazioni essenziali; le condizioni di acquisto restano invariate." },
    fr: { title: "Une fiche de déstockage plus claire", message: "L’avis de déstockage résume le retrait sans minimum de commande, le temps restant et les unités disponibles à ajouter. Les clients voient l’essentiel en un coup d’œil ; les conditions d’achat restent inchangées." },
    pt: { title: "Liquidação mais clara na ficha", message: "O aviso de liquidação resume a recolha sem pedido mínimo, o tempo restante e as unidades disponíveis para adicionar. Os clientes consultam o essencial num instante; as condições de compra mantêm-se." },
  },
};

export const logoPreparationAnnouncementDraft = {
  "id": "logo-preparation-2026-10",
  "revision": 1,
  "category": "improvement",
  "severity": "info",
  "title": "Sube tu logo y listo",
  "message": "Selecciona tu logo en los ajustes del backoffice: se prepara y guarda automáticamente, sin pasos de confirmación. Quitamos el fondo exterior cuando se puede separar y ajustamos los márgenes.",
  "detail": "El original se conserva internamente. Si no podemos separar el fondo con seguridad, guardamos la imagen con su fondo y mostramos un aviso breve. Para actualizar un logo anterior, vuelve a subir su archivo.",
  "translations": {
    "en": {
      "title": "Upload your logo and you’re done",
      "message": "Select your logo in backoffice settings: it is prepared and saved automatically, with no confirmation steps. We remove the outer background when it can be separated and adjust the margins.",
      "detail": "The original is retained internally. If the background cannot be safely separated, we save the image with its background and show a short notice. To update an older logo, upload its file again."
    },
    "it": {
      "title": "Carica il tuo logo e basta",
      "message": "Seleziona il logo nelle impostazioni del backoffice: viene preparato e salvato automaticamente, senza conferme. Rimuoviamo lo sfondo esterno quando è separabile e adattiamo i margini.",
      "detail": "L’originale viene conservato internamente. Se lo sfondo non può essere separato con sicurezza, salviamo l’immagine con lo sfondo e mostriamo un breve avviso. Per aggiornare un logo precedente, carica nuovamente il file."
    },
    "fr": {
      "title": "Chargez votre logo, et c’est tout",
      "message": "Sélectionnez votre logo dans les paramètres du backoffice : il est préparé et enregistré automatiquement, sans confirmation. Nous supprimons le fond extérieur lorsqu’il peut être séparé et ajustons les marges.",
      "detail": "L’original est conservé en interne. Si le fond ne peut pas être séparé avec certitude, nous enregistrons l’image avec son fond et affichons un bref message. Pour actualiser un ancien logo, chargez à nouveau son fichier."
    },
    "pt": {
      "title": "Carregue o seu logótipo e pronto",
      "message": "Selecione o logótipo nas definições do backoffice: é preparado e guardado automaticamente, sem confirmações. Removemos o fundo exterior quando é possível separá-lo e ajustamos as margens.",
      "detail": "O original fica guardado internamente. Se não conseguirmos separar o fundo com segurança, guardamos a imagem com o fundo e mostramos um aviso breve. Para atualizar um logótipo anterior, carregue novamente o ficheiro."
    }
  }
};

export const unifiedStoreGateAnnouncementDraft = {
  id: "unified-store-gate-2026-10", revision: 1,
  category: "improvement", severity: "info",
  title: "Una entrada común para todas las pizzerías",
  message: "La entrada muestra el logo de tu negocio sobre el mismo fondo animado y el botón Pedir en línea. Espera los datos del negocio antes de mostrar el logo definitivo, sin cambiar de imagen al terminar la carga. Si no tienes logo, aparece el nombre de tu pizzería.",
  translations: {
    en: { title: "A shared entrance for every pizzeria", message: "The entrance displays your business logo on the same animated background with the Pedir en línea button. It waits for business data before showing the final logo, without switching images when loading finishes. If you have no logo, your pizzeria name appears." },
    it: { title: "Un ingresso comune per tutte le pizzerie", message: "L’ingresso mostra il logo della tua attività sullo stesso sfondo animato con il pulsante Pedir en línea. Attende i dati dell’attività prima di mostrare il logo definitivo, senza cambiare immagine al termine del caricamento. Se non hai un logo, appare il nome della pizzeria." },
    fr: { title: "Une entrée commune à toutes les pizzerias", message: "L’entrée affiche le logo de votre établissement sur le même fond animé avec le bouton Pedir en línea. Elle attend les données de l’établissement avant d’afficher le logo définitif, sans changer d’image à la fin du chargement. Sans logo, le nom de votre pizzeria apparaît." },
    pt: { title: "Uma entrada comum para todas as pizzarias", message: "A entrada apresenta o logótipo do seu negócio sobre o mesmo fundo animado e o botão Pedir en línea. Aguarda os dados do negócio antes de mostrar o logótipo definitivo, sem trocar a imagem quando termina o carregamento. Se não tiver logótipo, aparece o nome da pizzaria." },
  },
};

export const partnerLogoAnnouncementDraft = {
  id: "partner-logo-2026-10", revision: 1,
  category: "improvement", severity: "info",
  title: "Tu logo en la entrada y en cupones",
  message: "El logo que subes en los ajustes del backoffice identifica tu negocio en la entrada, al iniciar el pedido y en la galería de cupones. Si falta o no carga, el nombre sigue visible. La carta ya no utiliza el logo como fondo gris.",
  detail: "El logo se comparte entre las sucursales del negocio. Al reemplazarlo, el anterior se conserva hasta guardar correctamente el nuevo. Para mostrarlo sin recuadro, utiliza un PNG con fondo transparente y sin márgenes grandes.",
  translations: {
    en: { title: "Your logo at the entrance and in coupons", message: "The logo uploaded in backoffice settings identifies your business at the entrance, when starting an order and in the coupon gallery. If it is missing or fails to load, the name remains visible. The menu no longer uses the logo as a grey background.", detail: "The logo is shared across your business locations. When replacing it, the previous logo is kept until the new one is saved successfully. To display it without a rectangle, use a PNG with a transparent background and no large margins." },
    it: { title: "Il tuo logo all’ingresso e nei coupon", message: "Il logo caricato nelle impostazioni del backoffice identifica la tua attività all’ingresso, all’inizio dell’ordine e nella galleria dei coupon. Se manca o non si carica, il nome resta visibile. Il menu non usa più il logo come sfondo grigio.", detail: "Il logo è condiviso tra le sedi dell’attività. Quando lo sostituisci, il precedente viene conservato finché il nuovo non è salvato correttamente. Per mostrarlo senza riquadro, usa un PNG con sfondo trasparente e senza margini ampi." },
    fr: { title: "Votre logo à l’entrée et dans les coupons", message: "Le logo chargé dans les paramètres du backoffice identifie votre établissement à l’entrée, au début de la commande et dans la galerie de coupons. S’il manque ou ne se charge pas, le nom reste visible. La carte n’utilise plus le logo comme fond gris.", detail: "Le logo est partagé entre les points de vente de votre établissement. Lors de son remplacement, le précédent est conservé jusqu’à l’enregistrement réussi du nouveau. Pour l’afficher sans rectangle, utilisez un PNG à fond transparent et sans grandes marges." },
    pt: { title: "O seu logótipo na entrada e nos cupões", message: "O logótipo carregado nas definições do backoffice identifica o seu negócio na entrada, ao iniciar o pedido e na galeria de cupões. Se faltar ou não carregar, o nome continua visível. A ementa já não utiliza o logótipo como fundo cinzento.", detail: "O logótipo é partilhado entre as lojas do negócio. Ao substituí-lo, o anterior é mantido até o novo ser guardado com sucesso. Para o mostrar sem retângulo, utilize um PNG com fundo transparente e sem margens grandes." },
  },
};

export const ingredientDiscoveryAnnouncementDraft = {
  id: "ingredient-discovery-options-2026-09", revision: 1,
  category: "improvement", severity: "info",
  title: "Más ayuda al buscar ingredientes",
  message: "En Global Manager, buscar entrecot o aceitunas verdes muestra una opción documentada de la lista maestra y explica su alcance: entrecot de lomo alto o aceituna Gordal. Revisa la explicación antes de elegir la ficha.",
  translations: {
    en: { title: "More help when searching for ingredients", message: "In Global Manager, searching for entrecot or aceitunas verdes shows a documented option from the master list and explains its scope: ribeye or Gordal olives. Read the explanation before choosing the record." },
    it: { title: "Più aiuto nella ricerca degli ingredienti", message: "In Global Manager, cercando entrecot o aceitunas verdes viene mostrata un’opzione documentata della lista principale con il suo ambito: ribeye oppure olive Gordal. Leggi la spiegazione prima di scegliere la scheda." },
    fr: { title: "Plus d’aide pour rechercher des ingrédients", message: "Dans Global Manager, une recherche de entrecot ou aceitunas verdes affiche une option documentée de la liste principale et précise sa portée : ribeye ou olives Gordal. Lisez l’explication avant de choisir la fiche." },
    pt: { title: "Mais ajuda na pesquisa de ingredientes", message: "No Global Manager, pesquisar entrecot ou aceitunas verdes apresenta uma opção documentada da lista principal e explica o seu âmbito: ribeye ou azeitonas Gordal. Leia a explicação antes de escolher a ficha." },
  },
};

export const inventoryLoadRecoveryAnnouncementDraft = {
  id: "inventory-load-recovery-2026-09", revision: 1,
  category: "improvement", severity: "info",
  title: "Estado de conexión del inventario",
  message: "El inventario avisa mientras carga y muestra un botón Reintentar si falla la conexión, para que puedas recuperar la lista desde la misma pantalla.",
  translations: {
    en: { title: "Inventory connection status", message: "Inventory shows when it is loading and offers a Retry button if the connection fails, so you can recover the list from the same screen." },
    it: { title: "Stato della connessione dell’inventario", message: "L’inventario indica il caricamento e mostra il pulsante Riprova se la connessione non riesce, per recuperare l’elenco dalla stessa schermata." },
    fr: { title: "État de connexion de l’inventaire", message: "L’inventaire indique le chargement et affiche un bouton Réessayer si la connexion échoue, pour retrouver la liste depuis le même écran." },
    pt: { title: "Estado da ligação do inventário", message: "O inventário indica quando está a carregar e mostra o botão Tentar novamente se a ligação falhar, para recuperar a lista no mesmo ecrã." },
  },
};

export const ingredientRestaurantTaxonomyAnnouncementDraft = {
  id: "ingredient-restaurant-families-2026-09", revision: 1,
  category: "improvement", severity: "info",
  title: "Ingredientes organizados para toda tu cocina",
  message: "El catálogo y el inventario se organizan en 14 familias. Ahora puedes encontrar panes, masas, pastas, cereales, lácteos y proteínas vegetales en sus propios grupos, además de los ingredientes habituales de tus pizzas.",
  detail: "Usa las categorías o busca por nombre para encontrar un ingrediente. Tus recetas, existencias y precios se conservan.",
  translations: {
    en: { title: "Ingredients organized for your whole kitchen", message: "The catalogue and inventory are organized into 14 families. Find bread, dough, pasta, grains, dairy and plant proteins in their own groups, alongside your usual pizza ingredients.", detail: "Use the categories or search by name to find an ingredient. Your recipes, stock and prices are preserved." },
    it: { title: "Ingredienti organizzati per tutta la tua cucina", message: "Il catalogo e l’inventario sono organizzati in 14 famiglie. Pane, impasti, pasta, cereali, latticini e proteine vegetali hanno ora i propri gruppi, accanto ai consueti ingredienti delle tue pizze.", detail: "Usa le categorie o cerca per nome per trovare un ingrediente. Ricette, scorte e prezzi restano invariati." },
    fr: { title: "Des ingrédients organisés pour toute votre cuisine", message: "Le catalogue et l’inventaire sont organisés en 14 familles. Retrouvez pains, pâtes à pain, pâtes alimentaires, céréales, produits laitiers et protéines végétales dans leurs propres groupes, aux côtés de vos ingrédients de pizza habituels.", detail: "Utilisez les catégories ou recherchez par nom pour trouver un ingrédient. Vos recettes, stocks et prix sont conservés." },
    pt: { title: "Ingredientes organizados para toda a sua cozinha", message: "O catálogo e o inventário estão organizados em 14 famílias. Pães, massas de pão, massas alimentícias, cereais, laticínios e proteínas vegetais têm agora os seus próprios grupos, além dos ingredientes habituais das suas pizzas.", detail: "Use as categorias ou pesquise pelo nome para encontrar um ingrediente. As suas receitas, existências e preços são preservados." },
  },
};

export const productSpecialNoticesAnnouncement = {
  id: "product-special-notices-2026-09", revision: 1, publishedAt: "2026-09-17T11:45:22.456Z", expiresAt: "2026-12-17T11:45:22.465Z",
  category: "improvement", severity: "info",
  title: "Más avisos especiales para tus platos",
  message: "En Avisos especiales de Pizza Creator puedes combinar Picante, Vegano, Vegetariano, Sin gluten, Kosher y Halal. En la carta comparten una etiqueta que alterna el texto verticalmente y cambia de color; la ficha del plato muestra todos juntos.",
  detail: "En móvil y escritorio, los avisos sobre la imagen se reservan para platos sin otra etiqueta: Top Deal, Trending y Próximo tienen prioridad. La ficha del plato conserva todos los avisos especiales. Los contadores de las ofertas quedan a la derecha debajo de la foto.",
  translations: {
    en: { title: "More special notices for your dishes", message: "Under Special notices in Pizza Creator, you can combine Spicy, Vegan, Vegetarian, Gluten-free, Kosher and Halal. The menu uses one label that cycles vertically through the notices and changes colour; the product details show them all together.", detail: "On mobile and desktop, notices over the image are reserved for dishes without another label: Top Deal, Trending and Upcoming take priority. The product details keep all special notices. Offer countdowns stay on the right below the photo." },
    it: { title: "Più avvisi speciali per i tuoi piatti", message: "In Avvisi speciali di Pizza Creator puoi combinare Piccante, Vegano, Vegetariano, Senza glutine, Kosher e Halal. Nel menu condividono un’etichetta che alterna il testo verticalmente e cambia colore; la scheda del piatto li mostra tutti insieme.", detail: "Su mobile e desktop, gli avvisi sull’immagine sono riservati ai piatti senza altre etichette: Top Deal, Trending e Prossimamente hanno la precedenza. La scheda del piatto conserva tutti gli avvisi speciali. I conti alla rovescia delle offerte restano a destra sotto la foto." },
    fr: { title: "Plus de mentions spéciales pour vos plats", message: "Dans Mentions spéciales de Pizza Creator, vous pouvez combiner Épicé, Végan, Végétarien, Sans gluten, Casher et Halal. Le menu utilise une seule étiquette qui fait défiler les mentions verticalement et change de couleur ; la fiche du plat les présente toutes ensemble.", detail: "Sur mobile et ordinateur, les mentions sur l’image sont réservées aux plats sans autre étiquette : Top Deal, Trending et À venir sont prioritaires. La fiche du plat conserve toutes les mentions spéciales. Les comptes à rebours des offres restent à droite sous la photo." },
    pt: { title: "Mais avisos especiais para os seus pratos", message: "Em Avisos especiais do Pizza Creator pode combinar Picante, Vegano, Vegetariano, Sem glúten, Kosher e Halal. Na ementa partilham uma etiqueta que alterna o texto verticalmente e muda de cor; a ficha do prato apresenta todos juntos.", detail: "No telemóvel e no computador, os avisos sobre a imagem ficam reservados aos pratos sem outra etiqueta: Top Deal, Trending e Em breve têm prioridade. A ficha do prato conserva todos os avisos especiais. As contagens decrescentes das ofertas ficam à direita por baixo da fotografia." },
  },
};

export const ingredientAvailableBadgeAnnouncement = {
  id: "inventory-available-badge-2026-09", revision: 1, publishedAt: "2026-09-17T11:45:22.456Z", expiresAt: "2026-12-17T11:45:22.465Z",
  category: "improvement", severity: "info",
  title: "Ingredientes disponibles más fáciles de distinguir",
  message: "La etiqueta Agregar tiene fondo amarillo y letras moradas. Identifica los ingredientes disponibles que todavía no has añadido a tu tienda, tanto en las categorías como en la búsqueda.",
  translations: {
    en: { title: "Available ingredients are easier to identify", message: "The Agregar label now has a yellow background and purple text. It identifies available ingredients you have not yet added to your store, in both categories and search results." },
    it: { title: "Ingredienti disponibili più facili da riconoscere", message: "L’etichetta Agregar ha uno sfondo giallo e un testo viola. Identifica gli ingredienti disponibili che non hai ancora aggiunto al negozio, nelle categorie e nei risultati di ricerca." },
    fr: { title: "Les ingrédients disponibles sont plus faciles à repérer", message: "L’étiquette Agregar a un fond jaune et un texte violet. Elle identifie les ingrédients disponibles que vous n’avez pas encore ajoutés à votre établissement, dans les catégories et les résultats de recherche." },
    pt: { title: "Ingredientes disponíveis mais fáceis de distinguir", message: "A etiqueta Agregar tem fundo amarelo e letras roxas. Identifica os ingredientes disponíveis que ainda não adicionou à sua loja, nas categorias e nos resultados da pesquisa." },
  },
};

export const notificationInboxAnnouncement = {
  id: "backoffice-notification-inbox-2026-09", revision: 1, publishedAt: "2026-09-17T11:45:22.456Z", expiresAt: "2026-12-17T11:45:22.465Z",
  category: "improvement", severity: "info",
  title: "Tus avisos, uno a uno",
  message: "Cada aviso aparece solo. Al marcarlo como leído, pasas al siguiente; al terminar todas las novedades aparece el botón Historial para volver a consultarlas. Si cierras antes, abre Avisos para continuar con lo que falta por leer.",
  detail: "El historial conserva los 10 avisos leídos más recientes en este navegador para tu negocio. Los anteriores siguen marcados como leídos. Las alertas de saldo SMS siguen pendientes mientras necesiten atención.",
  translations: {
    en: { title: "Your notifications, one at a time", message: "Each notification appears on its own. Marking it as read takes you to the next one; once you have read all updates, the History button appears so you can revisit them. If you close early, open Notifications to continue with unread updates.", detail: "History keeps the 10 most recent read notifications in this browser for your business. Older notifications remain marked as read. SMS balance alerts stay pending while they need attention." },
    it: { title: "Le tue notifiche, una alla volta", message: "Ogni notifica appare da sola. Segnandola come letta passi alla successiva; dopo aver letto tutte le novità appare il pulsante Cronologia per rileggerle. Se chiudi prima, apri Notifiche per continuare con quelle ancora da leggere.", detail: "La cronologia conserva le 10 notifiche lette più recenti in questo browser per la tua attività. Quelle precedenti restano contrassegnate come lette. Gli avvisi sul saldo SMS restano in sospeso finché richiedono attenzione." },
    fr: { title: "Vos notifications, une à la fois", message: "Chaque notification apparaît seule. La marquer comme lue vous fait passer à la suivante ; une fois toutes les nouveautés lues, le bouton Historique apparaît pour les consulter à nouveau. Si vous fermez avant la fin, ouvrez Notifications pour reprendre la lecture.", detail: "L’historique conserve les 10 notifications lues les plus récentes dans ce navigateur pour votre établissement. Les anciennes restent marquées comme lues. Les alertes de solde SMS restent en attente tant qu’elles nécessitent une intervention." },
    pt: { title: "As suas notificações, uma de cada vez", message: "Cada notificação aparece sozinha. Ao marcá-la como lida passa à seguinte; depois de ler todas as novidades aparece o botão Histórico para voltar a consultá-las. Se fechar antes, abra Notificações para continuar com as que faltam ler.", detail: "O histórico conserva as 10 notificações lidas mais recentes neste navegador para o seu negócio. As anteriores continuam marcadas como lidas. Os alertas de saldo SMS continuam pendentes enquanto precisarem de atenção." },
  },
};

export const ingredientCatalogEditorAnnouncement = {
  id: "ingredient-catalog-editor-2026-09", revision: 1, publishedAt: "2026-09-17T11:45:22.456Z", expiresAt: "2026-12-17T11:45:22.465Z",
  category: "improvement", severity: "info",
  title: "Editar y recuperar ingredientes desde una sola ficha",
  message: "En Global Manager, Editar reúne nombres, idiomas y foto. Eliminar del panel devuelve el ingrediente a la bolsa general y conserva su ficha para recuperarla. Si está en uso, la retirada se bloquea.",
  detail: "La lista maestra se conserva. Uso global indica las tiendas activas que tienen habilitado el ingrediente; no mide ventas.",
  translations: {
    en: { title: "Edit and restore ingredients in one form", message: "In Global Manager, Edit brings names, languages and the photo together. Removing an ingredient from the panel returns it to the general pool and preserves its record for restoration. Ingredients in use cannot be removed.", detail: "The master list is preserved. Global usage shows the active stores where the ingredient is enabled; it does not measure sales." },
    it: { title: "Modificare e recuperare ingredienti in un’unica scheda", message: "In Global Manager, Modifica riunisce nomi, lingue e foto. Rimuovere un ingrediente dal pannello lo restituisce al catalogo generale conservandone la scheda per recuperarla. Gli ingredienti in uso non possono essere rimossi.", detail: "La lista principale viene conservata. Uso globale indica i negozi attivi in cui l’ingrediente è abilitato; non misura le vendite." },
    fr: { title: "Modifier et récupérer les ingrédients dans une seule fiche", message: "Dans Global Manager, Modifier regroupe les noms, les langues et la photo. Retirer un ingrédient du panneau le renvoie dans la réserve générale en conservant sa fiche pour le récupérer. Les ingrédients utilisés ne peuvent pas être retirés.", detail: "La liste principale est conservée. Utilisation globale indique les établissements actifs où l’ingrédient est activé ; elle ne mesure pas les ventes." },
    pt: { title: "Editar e recuperar ingredientes numa única ficha", message: "No Global Manager, Editar reúne nomes, idiomas e fotografia. Retirar um ingrediente do painel devolve-o ao catálogo geral e conserva a ficha para o recuperar. Os ingredientes em uso não podem ser retirados.", detail: "A lista principal é conservada. Uso global indica as lojas ativas onde o ingrediente está habilitado; não mede vendas." },
  },
};

export const posPaymentReceiptAnnouncement = {
  id: "pos-payment-receipt-2026-09", revision: 1, publishedAt: "2026-09-17T11:45:22.456Z", expiresAt: "2026-12-17T11:45:22.465Z",
  category: "improvement", severity: "info",
  title: "Estado del pago más claro en el ticket",
  message: "Los pedidos cobrados con tarjeta muestran Tarjeta pagada. Efectivo pendiente queda reservado para los pedidos en efectivo que siguen por cobrar; el efectivo confirmado muestra Efectivo cobrado.",
  detail: "La pantalla y el ticket usan el mismo estado. En SUNMI, esta mejora requiere actualizar la app a la versión 0.3.9.",
  translations: {
    en: { title: "Clearer payment status on receipts", message: "Orders paid by card show Tarjeta pagada. Efectivo pendiente is reserved for cash orders that still need to be collected; confirmed cash payments show Efectivo cobrado.", detail: "The screen and receipt use the same status. On SUNMI, this improvement requires app version 0.3.9." },
    it: { title: "Stato del pagamento più chiaro sullo scontrino", message: "Gli ordini pagati con carta mostrano Tarjeta pagada. Efectivo pendiente è riservato agli ordini in contanti ancora da incassare; i pagamenti in contanti confermati mostrano Efectivo cobrado.", detail: "Schermata e scontrino usano lo stesso stato. Su SUNMI, questa miglioria richiede la versione 0.3.9 dell’app." },
    fr: { title: "Un état du paiement plus clair sur le ticket", message: "Les commandes réglées par carte affichent Tarjeta pagada. Efectivo pendiente est réservé aux commandes en espèces restant à encaisser ; les paiements en espèces confirmés affichent Efectivo cobrado.", detail: "L’écran et le ticket utilisent le même état. Sur SUNMI, cette amélioration nécessite la version 0.3.9 de l’application." },
    pt: { title: "Estado do pagamento mais claro no talão", message: "Os pedidos pagos com cartão mostram Tarjeta pagada. Efectivo pendiente fica reservado aos pedidos em dinheiro ainda por cobrar; os pagamentos em dinheiro confirmados mostram Efectivo cobrado.", detail: "O ecrã e o talão usam o mesmo estado. No SUNMI, esta melhoria requer a versão 0.3.9 da aplicação." },
  },
};

export const ingredientRemovalAnnouncement = {
  id: "pizza-ingredient-removals-2026-09",
  revision: 1,
  publishedAt: "2026-09-16T09:06:22.000Z",
  expiresAt: "2026-12-16T09:06:22.000Z",
  category: "improvement",
  severity: "info",
  title: "Pizzas con ingredientes a elección",
  message: "Tus clientes pueden quitar ingredientes de las pizzas enteras de carta. El desplegable lee automáticamente los ingredientes guardados en la receta, igual que la descripción, sin tener que activarlos uno a uno.",
  detail: "El precio se mantiene. Las retiradas se pueden editar en el carrito y se conservan al repetir un pedido. Cocina y ticket agrupan retiradas y extras bajo CAMBIOS en cada pizza; si no hay modificaciones, muestran Receta original. El SUNMI requiere la app 0.3.8. Las mitades y las pizzas de promociones quedan para una próxima fase.",
  translations: {
    en: { title: "Let customers leave ingredients out", message: "Customers can remove ingredients from whole menu pizzas. The dropdown automatically reads the ingredients saved in the recipe, just like the description, without enabling them one by one.", detail: "The price stays the same. Removals can be edited in the cart and are kept when repeating an order. Kitchen and receipt group removals and extras under CAMBIOS for each pizza; unchanged pizzas show Receta original. SUNMI requires app 0.3.8. Half pizzas and pizzas in promotions will follow in a later phase." },
    it: { title: "Pizze con ingredienti a scelta", message: "I clienti possono togliere ingredienti dalle pizze intere del menu. Il menu a discesa legge automaticamente gli ingredienti salvati nella ricetta, come la descrizione, senza doverli attivare uno per uno.", detail: "Il prezzo non cambia. Le rimozioni sono modificabili nel carrello e vengono conservate ripetendo l’ordine. Cucina e scontrino raggruppano rimozioni ed extra sotto CAMBIOS per ogni pizza; senza modifiche appare Receta original. SUNMI richiede l’app 0.3.8. Le mezze pizze e le pizze nelle promozioni arriveranno in una fase successiva." },
    fr: { title: "Des pizzas avec les ingrédients au choix", message: "Les clients peuvent retirer des ingrédients des pizzas entières de la carte. La liste déroulante lit automatiquement les ingrédients enregistrés dans la recette, comme la description, sans devoir les activer un par un.", detail: "Le prix reste identique. Les retraits sont modifiables dans le panier et conservés lors d’une nouvelle commande identique. La cuisine et le ticket regroupent retraits et suppléments sous CAMBIOS pour chaque pizza ; sans modification, Receta original s’affiche. SUNMI nécessite l’app 0.3.8. Les demi-pizzas et les pizzas des promotions suivront dans une prochaine phase." },
    pt: { title: "Pizzas com ingredientes à escolha", message: "Os clientes podem retirar ingredientes das pizzas inteiras da ementa. A lista lê automaticamente os ingredientes guardados na receita, tal como a descrição, sem ser necessário ativá-los um a um.", detail: "O preço mantém-se. As retiradas podem ser editadas no carrinho e são conservadas ao repetir o pedido. Cozinha e talão agrupam retiradas e extras sob CAMBIOS em cada pizza; sem alterações, aparece Receta original. O SUNMI requer a app 0.3.8. As metades e as pizzas de promoções ficam para uma fase posterior." },
  },
};

// Published after verifying the matching storefront release.
export const singleLineCardPricesAnnouncement = {
  id: 'single-line-card-prices-2026-10', revision: 1, category: 'improvement', severity: 'info',
  publishedAt: '2026-10-01T11:31:42.000Z', expiresAt: '2027-01-01T11:31:42.000Z',
  title: 'Precios más claros en el móvil',
  message: 'La moneda y el importe permanecen juntos en una línea en las tarjetas de la carta. Si falta espacio en un Top Deal, la disponibilidad pasa debajo. Revisa tu carta desde el móvil; no necesitas cambiar los precios.',
  translations: {
    en: { title: 'Clearer prices on mobile', message: 'The currency and amount stay together on one line in menu cards. If a Top Deal runs out of space, availability moves below. Check your menu on mobile; no price changes are needed.' },
    it: { title: 'Prezzi più chiari sul cellulare', message: 'Valuta e importo restano insieme su una riga nelle schede del menu. Se manca spazio in un Top Deal, la disponibilità passa sotto. Controlla il menu dal cellulare; non occorre modificare i prezzi.' },
    fr: { title: 'Des prix plus lisibles sur mobile', message: 'La devise et le montant restent ensemble sur une ligne dans les fiches de la carte. Si un Top Deal manque de place, la disponibilité passe en dessous. Consultez votre carte sur mobile ; aucun changement de prix n’est nécessaire.' },
    pt: { title: 'Preços mais claros no telemóvel', message: 'A moeda e o valor ficam juntos numa linha nos cartões da ementa. Se faltar espaço num Top Deal, a disponibilidade passa para baixo. Consulte a ementa no telemóvel; não precisa de alterar os preços.' },
  },
};

export const backofficeAnnouncements = [
  {
    id: 'partner-menu-category-order-2026-12', revision: 1, category: 'improvement', severity: 'info',
    publishedAt: '2026-12-14T09:19:00.000Z', expiresAt: '2027-03-14T23:59:59.000Z',
    title: 'Un solo orden de categorías para todas tus tiendas',
    message: 'La carta ya respeta el orden guardado en el backoffice. Arrastra las categorías con productos para cambiarlo en todas tus tiendas. Cada una muestra solo las categorías con productos disponibles.',
    translations: {
      en: { title: 'One category order for all your stores', message: 'The menu now follows the order saved in the backoffice. Drag categories with products to reorder them for all stores. Each store shows only categories with available products.' },
      it: { title: 'Un unico ordine delle categorie per tutti i tuoi punti vendita', message: 'Il menu rispetta ora l’ordine salvato nel backoffice. Trascina le categorie con prodotti per cambiarne l’ordine in tutti i punti vendita. Ogni punto vendita mostra solo le categorie con prodotti disponibili.' },
      fr: { title: 'Un même ordre des catégories pour tous vos points de vente', message: 'La carte suit désormais l’ordre enregistré dans le backoffice. Faites glisser les catégories contenant des produits pour les réorganiser dans tous vos points de vente. Chacun affiche uniquement les catégories avec des produits disponibles.' },
      pt: { title: 'Uma ordem de categorias para todas as suas lojas', message: 'A ementa já respeita a ordem guardada no backoffice. Arraste as categorias com produtos para alterar a ordem em todas as lojas. Cada loja apresenta apenas as categorias com produtos disponíveis.' },
    },
  },
  { ...promoAvailabilityAnnouncementDraft, publishedAt: '2026-11-01T00:00:00.000Z', expiresAt: '2027-02-01T23:59:59.000Z' },
  { ...compactCouponGalleryAnnouncementDraft, publishedAt: "2026-10-14T11:39:10.000Z", expiresAt: "2027-01-14T23:59:59.000Z" },
  { ...landingProductHeroAnnouncementDraft, publishedAt: "2026-10-09T12:03:37.169Z", expiresAt: "2027-01-09T23:59:59.000Z" },
  qrSmsConfirmationAnnouncement,
  qrSingleSmsAnnouncement,
  qrCustomerMetricsAnnouncement,
  singleLineCardPricesAnnouncement,
  productSpecialNoticesAnnouncement,
  ingredientAvailableBadgeAnnouncement,
  notificationInboxAnnouncement,
  ingredientCatalogEditorAnnouncement,
  posPaymentReceiptAnnouncement,
  ingredientRemovalAnnouncement,
  {
    id: "ingredient-translation-flow-2026-09", revision: 1,
    publishedAt: "2026-09-12T17:00:00.000Z", expiresAt: "2026-12-12T17:00:00.000Z",
    category: "improvement", severity: "info", title: "Un solo proceso para los idiomas de ingredientes",
    message: "En Global Manager, añadir un ingrediente confirma sus siete nombres. La ficha de semántica muestra los idiomas guardados y señala los que faltan; puedes completar una ficha antigua y confirmar sus nombres al guardar.",
    translations: {
      en: { title: "One process for ingredient languages", message: "In Global Manager, adding an ingredient confirms its seven names. The semantics panel shows saved languages and highlights missing ones; you can complete an older ingredient and confirm its names when saving." },
      it: { title: "Un unico processo per le lingue degli ingredienti", message: "In Global Manager, aggiungere un ingrediente conferma i suoi sette nomi. La scheda semantica mostra le lingue salvate e segnala quelle mancanti; puoi completare un ingrediente precedente e confermarne i nomi al salvataggio." },
      fr: { title: "Un seul processus pour les langues des ingrédients", message: "Dans Global Manager, l’ajout d’un ingrédient confirme ses sept noms. La fiche sémantique affiche les langues enregistrées et signale celles qui manquent ; vous pouvez compléter un ancien ingrédient et confirmer ses noms en enregistrant." },
      pt: { title: "Um único processo para os idiomas dos ingredientes", message: "No Global Manager, adicionar um ingrediente confirma os seus sete nomes. A ficha de semântica mostra os idiomas guardados e assinala os que faltam; pode completar um ingrediente antigo e confirmar os nomes ao guardar." },
    },
  },
  {
    id: "pos-pause-queue-2026-09", revision: 1,
    publishedAt: "2026-09-12T16:00:00.000Z", expiresAt: "2026-12-12T16:00:00.000Z",
    category: "improvement", severity: "info", title: "La pausa del POS web ocupa toda la pantalla de pedidos",
    message: "Al pausar las operaciones en el POS web, la cola y los tickets quedan ocultos aunque haya pedidos programados. Pulsa Reanudar operaciones para volver a verlos; los pedidos se conservan.",
    translations: {
      en: { title: "Web POS pause fills the order screen", message: "When operations are paused in the web POS, the queue and tickets stay hidden even if there are scheduled orders. Select Resume operations to see them again; your orders are preserved." },
      it: { title: "La pausa del POS web occupa tutta la schermata degli ordini", message: "Quando metti in pausa le operazioni nel POS web, la coda e i ticket restano nascosti anche se ci sono ordini programmati. Premi Riprendi operazioni per rivederli; gli ordini vengono conservati." },
      fr: { title: "La pause du POS web occupe tout l’écran des commandes", message: "Lorsque les opérations sont en pause dans le POS web, la file et les tickets restent masqués même si des commandes sont programmées. Appuyez sur Reprendre les opérations pour les retrouver ; vos commandes sont conservées." },
      pt: { title: "A pausa do POS web ocupa todo o ecrã de pedidos", message: "Ao pausar as operações no POS web, a fila e os tickets ficam ocultos mesmo que existam pedidos agendados. Prima Retomar operações para os voltar a ver; os pedidos são preservados." },
    },
  },
  {
    id: "inventory-ingredient-details-2026-09", revision: 1,
    publishedAt: "2026-09-12T00:00:00.000Z", expiresAt: "2026-12-12T00:00:00.000Z",
    category: "improvement", severity: "info", title: "Una ficha de ingredientes más clara",
    message: "El precio base, la descripción y la foto de tus ingredientes se guardan para tu negocio. Los alias y alérgenos muestran la referencia del catálogo global, y la ausencia de información ya no se presenta como ausencia de alérgenos.",
    detail: "Usar un precio sugerido solo rellena la ficha abierta. Las traducciones y su revisión se consultan en la sección de identidad. Las tarjetas del inventario ajustan los nombres largos y muestran alérgenos y precio en filas separadas.",
    translations: {
      en: { title: "Clearer ingredient details", message: "Ingredient base prices, descriptions and photos are saved for your business. Aliases and allergens show the global catalog reference; missing information is no longer presented as an absence of allergens.", detail: "Using a suggested price only fills in the open form. Translations and their review status are available in the identity section. Inventory cards wrap long names and display allergens and price on separate rows." },
      it: { title: "Schede ingredienti più chiare", message: "Prezzi base, descrizioni e foto degli ingredienti vengono salvati per la tua attività. Alias e allergeni mostrano il riferimento del catalogo globale; i dati mancanti non vengono più presentati come assenza di allergeni.", detail: "Il prezzo suggerito compila soltanto la scheda aperta. Traduzioni e stato della revisione sono nella sezione identità. Le schede dell’inventario adattano i nomi lunghi e mostrano allergeni e prezzo su righe separate." },
      fr: { title: "Des fiches ingrédients plus claires", message: "Les prix de base, descriptions et photos sont enregistrés pour votre entreprise. Les alias et allergènes affichent la référence du catalogue global ; les données manquantes ne sont plus présentées comme une absence d’allergènes.", detail: "Le prix suggéré remplit uniquement la fiche ouverte. Les traductions et leur état de vérification figurent dans la section identité. Les cartes de l’inventaire adaptent les noms longs et affichent les allergènes et le prix sur des lignes séparées." },
      pt: { title: "Fichas de ingredientes mais claras", message: "Os preços base, descrições e fotos são guardados para o seu negócio. Os nomes alternativos e alergénios mostram a referência do catálogo global; dados em falta já não são apresentados como ausência de alergénios.", detail: "O preço sugerido preenche apenas a ficha aberta. As traduções e o estado da revisão estão na secção de identidade. Os cartões do inventário ajustam os nomes longos e mostram alergénios e preço em linhas separadas." },
    },
  },
  {
    id: "backoffice-notifications-2026-09",
    revision: 1,
    publishedAt: "2026-09-12T00:00:00.000Z",
    expiresAt: "2026-12-12T00:00:00.000Z",
    category: "improvement",
    severity: "info",
    title: "Lo importante, a primera vista",
    message: "Volta ahora te avisa al entrar si quedan pocos SMS o hay una mejora que debes conocer. Puedes volver a consultar los mensajes desde Avisos, en el menú lateral.",
    detail: "Los avisos de saldo siguen pendientes hasta que recargues. Las novedades dejan de abrirse cuando las marcas como leídas.",
    translations: {
      en: {
        title: "What matters, at a glance",
        message: "Volta now lets you know when you sign in if you're low on SMS or there's an improvement to discover. You can revisit messages under Notifications in the sidebar.",
        detail: "Balance alerts stay pending until you top up. Product updates stop opening automatically once you mark them as read.",
      },
      it: {
        title: "Quello che conta, a colpo d'occhio",
        message: "Volta ora ti avvisa all'accesso se rimangono pochi SMS o c'è una novità da scoprire. Puoi rileggere i messaggi da Notifiche nel menu laterale.",
        detail: "Gli avvisi sul saldo restano in sospeso fino alla ricarica. Le novità non si aprono più automaticamente dopo che le segni come lette.",
      },
      fr: {
        title: "L'essentiel, en un coup d'œil",
        message: "Volta vous avertit désormais à la connexion si votre solde SMS est faible ou si une amélioration vous attend. Retrouvez les messages dans Notifications, dans le menu latéral.",
        detail: "Les alertes de solde restent en attente jusqu'à la recharge. Les nouveautés ne s'ouvrent plus automatiquement une fois marquées comme lues.",
      },
      pt: {
        title: "O essencial, num relance",
        message: "A Volta avisa agora ao entrar se restam poucos SMS ou há uma melhoria para descobrir. Pode voltar a consultar as mensagens em Notificações, no menu lateral.",
        detail: "Os alertas de saldo ficam pendentes até carregar. As novidades deixam de abrir automaticamente quando as marca como lidas.",
      },
    },
  },
  {
    id: "backoffice-notifications-language-2026-09",
    revision: 1,
    publishedAt: "2026-09-12T08:00:00.000Z",
    expiresAt: "2026-12-12T00:00:00.000Z",
    category: "improvement",
    severity: "info",
    title: "Tus avisos, en tu idioma",
    message: "Las notificaciones siguen el idioma que elijas en el backoffice. Además, las alertas de SMS siguen comprobando tu saldo aunque las novedades no estén disponibles temporalmente.",
    translations: {
      en: { title: "Your notifications, in your language", message: "Notifications follow the language you choose in the backoffice. SMS alerts also keep checking your balance even when product updates are temporarily unavailable." },
      it: { title: "Le notifiche, nella tua lingua", message: "Le notifiche seguono la lingua scelta nel backoffice. Gli avvisi SMS continuano a verificare il saldo anche quando le novità sono temporaneamente non disponibili." },
      fr: { title: "Vos notifications, dans votre langue", message: "Les notifications suivent la langue choisie dans le backoffice. Les alertes SMS continuent à vérifier votre solde même lorsque les nouveautés sont temporairement indisponibles." },
      pt: { title: "As notificações, no seu idioma", message: "As notificações seguem o idioma escolhido no backoffice. Os alertas de SMS continuam a verificar o saldo mesmo quando as novidades estão temporariamente indisponíveis." },
    },
  },
];
// Publish only after the coordinated backend and storefront release.
export const checkoutAvailabilityAnnouncementDraft = {
  id: "checkout-ingredient-availability-2026-09", revision: 1,
  category: "maintenance", severity: "info",
  title: "Disponibilidad comprobada antes de confirmar pedidos",
  message: "Al desactivar un ingrediente en el inventario o en el POS, se comprueba su disponibilidad antes de crear nuevos pedidos. La carta abierta se actualiza automáticamente y el cliente conserva su carrito si debe revisarlo.",
  translations: {
    en: { title: "Availability checked before confirming orders", message: "When an ingredient is disabled in inventory or the POS, its availability is checked before new orders are created. Open menus refresh automatically, and customers keep their cart if it needs reviewing." },
    it: { title: "Disponibilità verificata prima di confermare gli ordini", message: "Quando un ingrediente viene disattivato nell’inventario o nel POS, la sua disponibilità viene verificata prima di creare nuovi ordini. Il menu aperto si aggiorna automaticamente e il cliente conserva il carrello se deve rivederlo." },
    fr: { title: "Disponibilité vérifiée avant de confirmer les commandes", message: "Lorsqu’un ingrédient est désactivé dans l’inventaire ou le POS, sa disponibilité est vérifiée avant la création de nouvelles commandes. Le menu ouvert se met à jour automatiquement et le client conserve son panier s’il doit le vérifier." },
    pt: { title: "Disponibilidade verificada antes de confirmar pedidos", message: "Quando um ingrediente é desativado no inventário ou no POS, a sua disponibilidade é verificada antes de criar novos pedidos. A ementa aberta atualiza-se automaticamente e o cliente mantém o carrinho caso tenha de o rever." },
  },
};

// Publish only with the coordinated backend/storefront release, after Sunmi QA.
export const checkoutPricingAnnouncementDraft = {
  id: "checkout-pricing-validation-2026-09", revision: 1,
  category: "improvement", severity: "info",
  title: "Precios y ofertas comprobados al confirmar el pedido",
  message: "El pedido comprueba los precios de productos y extras y las condiciones de promociones y regalos. Si algo cambia, el cliente conserva su carrito y ve qué artículo debe revisar. Los extras desactivados dejan de ofrecerse en esa tienda.",
  translations: {
    en: { title: "Prices and offers checked when confirming an order", message: "Orders check product and extra prices and the conditions of promotions and rewards. If something changes, customers keep their cart and see which item needs reviewing. Disabled extras are no longer offered at that store." },
    it: { title: "Prezzi e offerte verificati alla conferma dell’ordine", message: "L’ordine verifica i prezzi dei prodotti e degli extra e le condizioni di promozioni e omaggi. Se qualcosa cambia, il cliente conserva il carrello e vede quale articolo deve controllare. Gli extra disattivati non vengono più offerti in quel negozio." },
    fr: { title: "Prix et offres vérifiés à la confirmation de la commande", message: "La commande vérifie les prix des produits et des suppléments ainsi que les conditions des promotions et des cadeaux. En cas de changement, le client conserve son panier et voit quel article vérifier. Les suppléments désactivés ne sont plus proposés dans ce magasin." },
    pt: { title: "Preços e ofertas verificados ao confirmar o pedido", message: "O pedido verifica os preços dos produtos e extras e as condições das promoções e ofertas. Se algo mudar, o cliente mantém o carrinho e vê que artigo deve rever. Os extras desativados deixam de ser disponibilizados nessa loja." },
  },
};

// Draft only: publish together with checkout, storefront and the updated POS.
export const checkoutDeliveryAnnouncementDraft = {
  id:"checkout-delivery-validation-2026-09",revision:1,category:"improvement",severity:"info",
  title:"Reparto revisado antes de confirmar el pedido",
  message:"La tarifa variable se comprueba con la dirección y la ruta en el servidor. Si cambia el coste, el cliente revisa el total antes de confirmar. Cuando se aplica la tarifa base por falta de ruta, el POS y los tickets indican que hay que confirmar el reparto con el cliente.",
  translations:{
    en:{title:"Delivery checked before confirming an order",message:"Variable delivery fees are checked using the address and route on the server. If the cost changes, customers review the total before confirming. When the base fee applies because no route is available, the POS and receipts indicate that delivery must be confirmed with the customer."},
    it:{title:"Consegna verificata prima di confermare l’ordine",message:"La tariffa variabile viene verificata tramite indirizzo e percorso sul server. Se il costo cambia, il cliente controlla il totale prima di confermare. Quando si applica la tariffa base perché il percorso non è disponibile, POS e scontrini indicano di confermare la consegna con il cliente."},
    fr:{title:"Livraison vérifiée avant la confirmation de la commande",message:"Le tarif variable est vérifié à partir de l’adresse et de l’itinéraire sur le serveur. Si le coût change, le client vérifie le total avant de confirmer. Lorsque le tarif de base s’applique faute d’itinéraire, le POS et les tickets indiquent de confirmer la livraison avec le client."},
    pt:{title:"Entrega verificada antes de confirmar o pedido",message:"A tarifa variável é verificada com o endereço e a rota no servidor. Se o custo mudar, o cliente revê o total antes de confirmar. Quando se aplica a tarifa base por falta de rota, o POS e os talões indicam que é necessário confirmar a entrega com o cliente."},
  },
};

// Draft: add release dates and include in the feed only once the storefront is deployed.
export const deliveryMethodSelectorAnnouncementDraft = {
  id: 'storefront-delivery-method-selector-2026-09', revision: 1,
  category: 'improvement', severity: 'info',
  title: 'Método de entrega más visible en la tienda online',
  message: 'La cabecera destaca en naranja si el pedido es para recoger o enviar a domicilio y alterna ese mensaje con el destino. Toca el destino o el pequeño lápiz para revisar el método de entrega desde el móvil o el ordenador.',
  translations: {
    en: { title: 'A clearer delivery method in your online store', message: 'The header highlights collection or home delivery in orange, alternating that message with the destination. Customers can tap the destination or small pencil to review their delivery method on mobile or desktop.' },
    it: { title: 'Modalità di consegna più visibile nel negozio online', message: 'L’intestazione evidenzia in arancione il ritiro o la consegna a domicilio, alternando il messaggio con la destinazione. Tocca la destinazione o la piccola matita per rivedere la modalità di consegna da telefono o computer.' },
    fr: { title: 'Un mode de livraison plus visible dans la boutique en ligne', message: 'L’en-tête met en évidence en orange le retrait ou la livraison à domicile, en alternant ce message avec la destination. Touchez la destination ou le petit crayon pour revoir le mode de livraison sur mobile ou ordinateur.' },
    pt: { title: 'Método de entrega mais visível na loja online', message: 'O cabeçalho destaca a laranja se o pedido é para recolha ou entrega ao domicílio, alternando a mensagem com o destino. Toque no destino ou no pequeno lápis para rever o método de entrega no telemóvel ou computador.' },
  },
};

// Draft: activate only with the corresponding POS/web rollout; one USB terminal is not a general release.
export const posCategoryAlignmentAnnouncementDraft = {
  id: 'pos-category-alignment-2026-09', revision: 1, category: 'improvement', severity: 'info',
  title: 'Categorías más legibles en el POS',
  message: 'Los nombres largos del inventario se muestran alineados a la izquierda en varias líneas, con los contadores separados a la derecha. Disponible en SUNMI desde la app 0.3.11.',
  translations: {
    en: { title: 'Clearer POS categories', message: 'Long inventory category names wrap onto left-aligned lines, with counts kept separately on the right. Available on SUNMI from app version 0.3.11.' },
    it: { title: 'Categorie più leggibili nel POS', message: 'I nomi lunghi delle categorie sono allineati a sinistra su più righe, con i conteggi separati a destra. Disponibile su SUNMI dalla versione 0.3.11.' },
    fr: { title: 'Catégories plus lisibles dans le POS', message: 'Les noms longs des catégories passent sur plusieurs lignes alignées à gauche, avec les compteurs séparés à droite. Disponible sur SUNMI à partir de la version 0.3.11.' },
    pt: { title: 'Categorias mais legíveis no POS', message: 'Os nomes longos das categorias aparecem em várias linhas alinhadas à esquerda, com os contadores separados à direita. Disponível no SUNMI a partir da versão 0.3.11.' },
  },
};
// Publish only with the coordinated storefront/backend rollout.
export const topDealDeletedProductRecoveryDraft = {
  id: "top-deal-deleted-product-recovery-2026-09", revision: 1,
  category: "improvement", severity: "info",
  title: "Editar Top Deals con productos eliminados",
  message: "Al guardar un Top Deal antiguo, se retiran las referencias a productos eliminados y se conservan los productos válidos. Si ya no queda ninguno, el backoffice te pide elegir otro antes de guardar.",
  translations: {
    en: { title: "Edit Top Deals with deleted products", message: "Saving an older Top Deal removes references to deleted products and keeps valid products. If none remain, the backoffice asks you to select another product before saving." },
    it: { title: "Modificare Top Deal con prodotti eliminati", message: "Salvando un vecchio Top Deal vengono rimossi i riferimenti ai prodotti eliminati e mantenuti quelli validi. Se non ne rimane nessuno, il backoffice chiede di selezionare un altro prodotto prima di salvare." },
    fr: { title: "Modifier les Top Deals avec des produits supprimés", message: "Enregistrer un ancien Top Deal retire les références aux produits supprimés et conserve les produits valides. S’il n’en reste aucun, le backoffice demande de choisir un autre produit avant d’enregistrer." },
    pt: { title: "Editar Top Deals com produtos eliminados", message: "Ao guardar um Top Deal antigo, são retiradas as referências a produtos eliminados e mantidos os produtos válidos. Se não restar nenhum, o backoffice pede para selecionar outro produto antes de guardar." },
  },
};

// Activate together with the updated backoffice after deployment.
export const linkedProductDeletionGuardDraft = {
  id: "linked-product-deletion-guard-2026-09", revision:1,category:"improvement",severity:"info",
  title:"Productos vinculados protegidos",
  message:"Al intentar eliminar un producto, un cartel amarillo de Volta con letras púrpuras muestra sus Top Deals, promos, incentivos y reglas de precio vinculados, con cantidades y nombres. Retira esas vinculaciones antes de eliminarlo; desactivar una oferta no elimina su vínculo.",
  translations:{
    en:{title:"Linked products protected",message:"When you try to delete a product, a yellow Volta notice with purple text lists its linked Top Deals, promos, incentives and price rules, with counts and names. Remove these links before deleting it; deactivating an offer does not remove its link."},
    it:{title:"Prodotti collegati protetti",message:"Quando provi a eliminare un prodotto, un avviso giallo Volta con testo viola elenca Top Deal, promo, incentivi e regole di prezzo collegati, con quantità e nomi. Rimuovi questi collegamenti prima di eliminarlo; disattivare un’offerta non elimina il collegamento."},
    fr:{title:"Protection des produits liés",message:"Lorsque vous essayez de supprimer un produit, un avis Volta jaune au texte violet affiche ses Top Deals, promos, récompenses et règles de prix liés, avec leurs nombres et noms. Retirez ces liens avant de le supprimer ; désactiver une offre ne retire pas son lien."},
    pt:{title:"Produtos associados protegidos",message:"Ao tentar eliminar um produto, um aviso amarelo da Volta com texto roxo apresenta os Top Deals, promos, incentivos e regras de preço associados, com quantidades e nomes. Remova essas associações antes de o eliminar; desativar uma oferta não elimina a associação."},
  },
};

// Activate with the matching storefront release.
export const catalogSurfaceAnnouncementDraft = {
  id:'catalog-continuous-surface-2026-09', revision:1, category:'improvement', severity:'info',
  title:'Más espacio al final de la carta',
  message:'El fondo de la carta se extiende hasta la zona de pago aunque una categoría tenga pocos productos. Las tarjetas dejan margen a ambos lados dentro del panel blanco. La última tarjeta conserva espacio para leerse completa al terminar de desplazarte, también en la vitrina ampliada.',
  translations:{
    en:{title:'More room at the end of the menu',message:'The menu background extends to the payment area even when a category has few products. Cards leave room on both sides inside the white panel. The last card has room to remain fully readable at the end of scrolling, including in the expanded catalog.'},
    it:{title:'Più spazio alla fine del menu',message:'Lo sfondo del menu si estende fino all’area di pagamento anche nelle categorie con pochi prodotti. Le schede lasciano spazio su entrambi i lati del pannello bianco. L’ultima scheda resta interamente leggibile alla fine dello scorrimento, anche nella vetrina ampliata.'},
    fr:{title:'Plus d’espace en bas de la carte',message:'Le fond de la carte s’étend jusqu’à la zone de paiement, même dans les catégories avec peu de produits. Les fiches gardent une marge de chaque côté dans le panneau blanc. La dernière fiche reste entièrement lisible en fin de défilement, y compris dans la vitrine agrandie.'},
    pt:{title:'Mais espaço no fim da ementa',message:'O fundo da ementa estende-se até à zona de pagamento mesmo nas categorias com poucos produtos. Os cartões deixam espaço dos dois lados dentro do painel branco. O último cartão mantém espaço para ser lido por completo no fim da deslocação, incluindo na montra ampliada.'},
  },
};

export const multiSizePricesAnnouncementDraft = {
  id:'multi-size-card-prices-2026-09', revision:1, category:'improvement', severity:'info',
  title:'Cada tamaño con su precio',
  message:'Los productos con varios tamaños alternan su precio y tamaño entre paréntesis cada dos segundos, con el ritmo de Trending. Los productos de un solo tamaño mantienen su presentación habitual.',
  translations:{
    en:{title:'A price for every size',message:'Products with multiple sizes rotate their price and size in parentheses every two seconds, matching the Trending cadence. Single-size products keep their usual presentation.'},
    it:{title:'Un prezzo per ogni formato',message:'I prodotti con più formati alternano prezzo e formato tra parentesi ogni due secondi, con il ritmo di Trending. I prodotti con un solo formato mantengono la presentazione abituale.'},
    fr:{title:'Un prix pour chaque taille',message:'Les produits proposés en plusieurs tailles alternent leur prix et leur taille entre parenthèses toutes les deux secondes, au rythme de Trending. Ceux à taille unique conservent leur présentation habituelle.'},
    pt:{title:'Um preço para cada tamanho',message:'Os produtos com vários tamanhos alternam o preço e o tamanho entre parênteses a cada dois segundos, ao ritmo de Trending. Os produtos de tamanho único mantêm a apresentação habitual.'},
  },
};

// Activate with the updated backoffice release.
export const compactTopDealsTableAnnouncementDraft = {
  id: 'compact-top-deals-table-2026-09', revision: 1, category: 'improvement', severity: 'info',
  title: 'Top Deals publicados más fáciles de leer',
  message: 'La tabla del backoffice muestra cantidad disponible y unidades usadas como 5 / 0, y solo el número de productos y tiendas seleccionados. Configurar hoy ocupa una sola línea. El símbolo ∞ indica cantidad ilimitada.',
  translations: {
    en: { title: 'Published Top Deals are easier to read', message: 'The backoffice table shows available quantity and used units as 5 / 0, and only the count of selected products and stores. Configure today stays on one line. The ∞ symbol means unlimited quantity.' },
    it: { title: 'Top Deal pubblicati più facili da leggere', message: 'La tabella del backoffice mostra quantità disponibile e unità utilizzate come 5 / 0, e solo il numero di prodotti e negozi selezionati. Configura oggi resta su una sola riga. Il simbolo ∞ indica quantità illimitata.' },
    fr: { title: 'Des Top Deals publiés plus lisibles', message: 'Le tableau du backoffice affiche la quantité disponible et les unités utilisées sous la forme 5 / 0, avec uniquement le nombre de produits et de boutiques sélectionnés. Configurer aujourd’hui tient sur une ligne. Le symbole ∞ indique une quantité illimitée.' },
    pt: { title: 'Top Deals publicados mais fáceis de ler', message: 'A tabela do backoffice mostra a quantidade disponível e as unidades utilizadas como 5 / 0, e apenas o número de produtos e lojas selecionados. Configurar hoje fica numa só linha. O símbolo ∞ indica quantidade ilimitada.' },
  },
};

export const clearanceTopDealAnnouncementDraft = {
  id: "clearance-top-deal-2026-09", revision: 1,
  category: "improvement", severity: "info",
  title: "Liquidación dentro de Top Deal",
  message: "Marca Producto en liquidación al crear o editar un Top Deal. Se identifica con una banda roja horizontal con el texto centrado que se desvanece y reaparece suavemente en la carta y permite recoger sin pedido mínimo, también en carritos mixtos. Conserva las cantidades y la duración del Top Deal.",
  detail: "El delivery exige el mínimo de productos después de descuentos, sin contar portes. La liquidación no recibe descuentos adicionales ni desbloquea regalos o envío gratis. Las promos conservan su precio global, aunque incluyan productos vendidos también en liquidación; los descuentos individuales no se acumulan. Conserva los beneficios de los demás productos y cobra los bloques adicionales de reparto que genere.",
  translations: {
    en: { title: "Clearance within Top Deal", message: "Select Clearance product when creating or editing a Top Deal. A horizontal red ribbon with centered text that gently fades out and back in identifies it on the menu and allows pickup without a minimum order, including mixed carts. Top Deal quantities and duration still apply.", detail: "Delivery requires the minimum product spend after discounts, excluding shipping. Clearance gets no extra discounts and does not unlock gifts or free shipping. Packs keep their configured total price even when a component is also sold on clearance; individual discounts do not stack. Other products keep their benefits; any additional delivery blocks caused by clearance are charged." },
    it: { title: "Liquidazione all’interno di Top Deal", message: "Seleziona Prodotto in liquidazione quando crei o modifichi un Top Deal. Una fascia rossa orizzontale con testo centrato che sfuma e riappare dolcemente identifica il prodotto nel menu e consente il ritiro senza ordine minimo, anche nei carrelli misti. Restano valide quantità e durata del Top Deal.", detail: "La consegna richiede l’importo minimo dei prodotti dopo gli sconti, escluse le spese di consegna. La liquidazione non riceve altri sconti né sblocca omaggi o consegna gratuita. Le promo mantengono il prezzo globale anche se includono prodotti venduti anche in liquidazione; gli sconti individuali non si sommano. Gli altri prodotti mantengono i benefici; i blocchi di consegna aggiuntivi generati dalla liquidazione sono a pagamento." },
    fr: { title: "Liquidation dans Top Deal", message: "Sélectionnez Produit en liquidation lors de la création ou de la modification d’un Top Deal. Un bandeau rouge horizontal au texte centré qui disparaît et réapparaît en douceur le signale sur la carte et permet le retrait sans minimum de commande, même avec d’autres produits. Les quantités et la durée du Top Deal restent applicables.", detail: "La livraison exige le minimum de produits après réductions, hors frais de livraison. La liquidation ne reçoit aucune réduction supplémentaire et ne débloque ni cadeaux ni livraison gratuite. Les packs conservent leur prix global même si un produit est aussi vendu en liquidation ; les réductions individuelles ne se cumulent pas. Les autres produits conservent leurs avantages ; les blocs de livraison supplémentaires dus à la liquidation sont facturés." },
    pt: { title: "Liquidação dentro do Top Deal", message: "Selecione Produto em liquidação ao criar ou editar um Top Deal. Uma faixa vermelha horizontal com texto centrado que desaparece e reaparece suavemente identifica o produto na ementa e permite recolha sem pedido mínimo, incluindo carrinhos mistos. Mantêm-se as quantidades e a duração do Top Deal.", detail: "A entrega exige o mínimo em produtos após descontos, sem contar portes. A liquidação não recebe descontos adicionais nem desbloqueia ofertas ou portes grátis. Os packs mantêm o preço global mesmo quando incluem produtos também vendidos em liquidação; os descontos individuais não se acumulam. Os restantes produtos mantêm os benefícios; os blocos de entrega adicionais gerados pela liquidação são cobrados." },
  },
};
// Draft: publish only after the coordinated web-auth migration and recovery checks.
// Keep outside the feed until APK 0.3.21 is installed and validated on a terminal.
export const posStartupDiagnosticsAnnouncementDraft = {
  id: 'pos-startup-diagnostics-2026-10', revision: 1, category: 'improvement', severity: 'info',
  title: 'Mensajes de inicio del POS más claros',
  message: 'El POS distingue los errores de registro, autorización y conexión al iniciar. Si no puede entrar, muestra un código para facilitar la revisión del terminal.',
  translations: {
    en: { title: 'Clearer POS startup messages', message: 'The POS distinguishes registration, authorization and connection errors at startup. If it cannot start, it shows a code to help diagnose the terminal.' },
    it: { title: 'Messaggi di avvio POS più chiari', message: 'Il POS distingue gli errori di registrazione, autorizzazione e connessione all’avvio. Se non può avviarsi, mostra un codice per facilitare la verifica del terminale.' },
    fr: { title: 'Des messages de démarrage POS plus clairs', message: 'Le POS distingue les erreurs d’enregistrement, d’autorisation et de connexion au démarrage. En cas d’échec, un code facilite la vérification du terminal.' },
    pt: { title: 'Mensagens de arranque do POS mais claras', message: 'O POS distingue erros de registo, autorização e ligação ao iniciar. Se não conseguir iniciar, apresenta um código para facilitar a verificação do terminal.' },
  },
};

export const simpleStoreListAnnouncementDraft = {
  id: 'store-list-simple-2026-10', revision: 1, category: 'improvement', severity: 'info',
  title: 'Tus tiendas, de un vistazo',
  message: 'La lista de tiendas muestra un único estado de pedidos online junto a su ubicación y métodos de entrega. En Gestionar encontrarás apertura y cierre de pedidos, edición, menú, horarios, acceso POS, reportes y reservas. También se corrige el aviso de carga al entrar con la cuenta del partner.',
  translations: {
    en: { title: 'Your stores at a glance', message: 'The store list shows one online-order status alongside location and fulfillment methods. Manage groups order reception, editing, menu, hours, POS access, reports and reservations. The loading error when using a partner account is also fixed.' },
    it: { title: 'I tuoi negozi a colpo d’occhio', message: 'L’elenco mostra un solo stato degli ordini online con posizione e modalità di consegna. Gestisci riunisce apertura e chiusura ordini, modifica, menu, orari, accesso POS, report e prenotazioni. È corretto anche l’errore di caricamento con l’account partner.' },
    fr: { title: 'Vos boutiques en un coup d’œil', message: 'La liste affiche un seul état des commandes en ligne avec l’adresse et les modes de livraison. Gérer regroupe ouverture et fermeture des commandes, modification, menu, horaires, accès POS, rapports et réservations. L’erreur de chargement avec le compte partner est également corrigée.' },
    pt: { title: 'As suas lojas num relance', message: 'A lista apresenta um único estado dos pedidos online junto à localização e métodos de entrega. Gerir reúne abertura e fecho de pedidos, edição, menu, horários, acesso POS, relatórios e reservas. Foi corrigido o erro de carregamento ao entrar com a conta do partner.' },
  },
};

export const simpleBackofficeAccessAnnouncementDraft = {
  id: 'business-access-2026-10', revision: 2, category: 'improvement', severity: 'info',
  title: 'Acceso sencillo y contraseña opcional',
  message: 'El usuario y la contraseña inicial son el identificador del partner. Puedes recordar este dispositivo durante 90 días y cambiar tu contraseña cuando quieras desde Ajustes → Cuenta y contraseña, sin longitud mínima ni caracteres especiales obligatorios. Si ya elegiste una contraseña, sigue vigente.',
  translations: {
    en: { title: 'Simple access and optional password changes', message: 'The initial username and password are your partner identifier. Remember this device for 90 days and change your password whenever you choose in Settings → Account and password, without a minimum length or required special characters. Any password you already chose remains valid.' },
    it: { title: 'Accesso semplice e cambio password facoltativo', message: 'Il nome utente e la password iniziali sono l’identificativo del partner. Puoi ricordare questo dispositivo per 90 giorni e cambiare la password in Impostazioni → Account e password, senza lunghezza minima o caratteri speciali obbligatori. La password già scelta resta valida.' },
    fr: { title: 'Accès simple et changement de mot de passe facultatif', message: 'L’identifiant et le mot de passe initiaux sont l’identifiant du partner. Vous pouvez mémoriser cet appareil pendant 90 jours et modifier le mot de passe dans Paramètres → Compte et mot de passe, sans longueur minimale ni caractères spéciaux obligatoires. Le mot de passe déjà choisi reste valide.' },
    pt: { title: 'Acesso simples e alteração opcional da palavra-passe', message: 'O utilizador e a palavra-passe iniciais são o identificador do partner. Pode lembrar este dispositivo durante 90 dias e alterar a palavra-passe em Definições → Conta e palavra-passe, sem comprimento mínimo nem caracteres especiais obrigatórios. A palavra-passe já escolhida mantém-se válida.' },
  },
};

export const businessAccessAnnouncementDraft = {
  id: "business-access-2026-10", revision: 1, category: "improvement", severity: "info",
  title: "El acceso de tu negocio",
  message: "Los enlaces del backoffice y del POS web identifican tu negocio. En la bienvenida recibirás un enlace temporal para crear tu contraseña. El acceso comprueba tu cuenta antes de mostrar datos.",
  translations: {
    en: { title: "Your business access", message: "The backoffice and web POS links identify your business. Your welcome email includes a temporary link to create your password. Access verifies your account before displaying data." },
    it: { title: "L’accesso della tua attività", message: "I link del backoffice e del POS web identificano la tua attività. L’email di benvenuto include un link temporaneo per creare la password. L’accesso verifica l’account prima di mostrare i dati." },
    fr: { title: "L’accès à votre établissement", message: "Les liens du backoffice et du POS web identifient votre établissement. L’email de bienvenue contient un lien temporaire pour créer votre mot de passe. L’accès vérifie votre compte avant d’afficher les données." },
    pt: { title: "O acesso ao seu negócio", message: "Os links do backoffice e do POS web identificam o seu negócio. O email de boas-vindas inclui um link temporário para criar a sua palavra-passe. O acesso verifica a conta antes de mostrar os dados." },
  },
};

// Publish only with the coordinated backend, backoffice and POS release.
export const storeReceptionAnnouncementDraft = {
  id: 'store-reception-2026-10', revision: 1, category: 'improvement', severity: 'info',
  title: 'Abrir pedidos con un estado claro',
  message: 'En Tiendas verás si la tienda está habilitada y si recibe pedidos online. Abrir pedidos comprueba la preparación y explica qué falta. El POS usa el mismo control; las pausas y los horarios conservan los pedidos programados.',
  translations: {
    en: { title: 'Open orders with a clear status', message: 'Stores now shows whether a store is enabled and receiving online orders. Open orders checks readiness and explains what is missing. The POS uses the same control; pauses and opening hours preserve scheduled orders.' },
    it: { title: 'Apri gli ordini con uno stato chiaro', message: 'In Negozi puoi vedere se il negozio è abilitato e riceve ordini online. Apri ordini verifica la preparazione e spiega cosa manca. Il POS usa lo stesso controllo; pause e orari conservano gli ordini programmati.' },
    fr: { title: 'Ouvrir les commandes avec un état clair', message: 'Boutiques indique si la boutique est activée et reçoit des commandes en ligne. Ouvrir les commandes vérifie la préparation et explique ce qui manque. Le POS utilise le même contrôle ; les pauses et horaires préservent les commandes programmées.' },
    pt: { title: 'Abrir pedidos com um estado claro', message: 'Em Lojas podes ver se a loja está habilitada e recebe pedidos online. Abrir pedidos verifica a preparação e explica o que falta. O POS usa o mesmo controlo; as pausas e os horários mantêm os pedidos agendados.' },
  },
};

// Publish only when the full offer/payment/signature flow is available.
export const onboardingCommercialAnnouncementDraft = {
  id: 'onboarding-commercial-2026-10', revision: 1, category: 'improvement', severity: 'info',
  title: 'Elige tu POS durante la incorporación',
  message: 'La fase 2 permite elegir compra al contado o cuotas y solicitar una oferta de alquiler. Puedes guardar el avance y revisar el resumen antes de enviarlo. El equipo y los SMS se pagan aparte de las ventas; enviar el formulario no realiza ningún cobro.',
  translations: {
    en: { title: 'Choose your POS during onboarding', message: 'Phase 2 lets you choose an upfront purchase or installments, or request a rental quote. Save your progress and review the summary before submitting. Equipment and SMS are paid separately from sales; submitting the form does not charge you.' },
    it: { title: 'Scegli il POS durante l’attivazione', message: 'La fase 2 permette di scegliere acquisto immediato o rate e richiedere un preventivo di noleggio. Puoi salvare i progressi e controllare il riepilogo prima dell’invio. Attrezzatura e SMS si pagano separatamente dalle vendite; l’invio non comporta addebiti.' },
    fr: { title: 'Choisissez votre POS pendant l’inscription', message: 'La phase 2 permet de choisir un achat comptant ou échelonné et de demander un devis de location. Enregistrez votre progression et vérifiez le récapitulatif avant l’envoi. Le matériel et les SMS sont payés séparément des ventes ; l’envoi du formulaire ne déclenche aucun paiement.' },
    pt: { title: 'Escolhe o POS durante a adesão', message: 'A fase 2 permite escolher compra a pronto ou em prestações e pedir uma proposta de aluguer. Podes guardar o progresso e rever o resumo antes de enviar. O equipamento e os SMS são pagos separadamente das vendas; enviar o formulário não gera cobranças.' },
  },
};
// Draft: activate only after the coordinated onboarding closure release.
export const onboardingEmailsAnnouncementDraft = {
  id: 'onboarding-three-emails-2026-10', revision: 2, category: 'improvement', severity: 'info',
  title: 'La incorporación en tres correos',
  message: 'Recibirás la solicitud, el contrato para firmar y pagar, y la bienvenida con el acceso de tu negocio. Si falla la bienvenida, Volta puede reenviarla sin repetir el alta ni el pago. La recepción de pedidos se abre después de preparar la tienda.',
  translations: {
    en: { title: 'Onboarding in three emails', message: 'You receive the application, the contract to sign and pay, and a welcome email with access to your business. If the welcome email fails, Volta can resend it without repeating activation or payment. Order reception opens after the store is ready.' },
    it: { title: 'L’adesione in tre email', message: 'Riceverai la richiesta, il contratto da firmare e pagare e il benvenuto con l’accesso alla tua attività. Se l’email di benvenuto non viene inviata, Volta può reinviarla senza ripetere l’attivazione o il pagamento. La ricezione degli ordini si apre dopo aver preparato il negozio.' },
    fr: { title: 'L’inscription en trois emails', message: 'Vous recevez la demande, le contrat à signer avant de payer, puis un email de bienvenue avec l’accès à votre établissement. En cas d’échec de l’envoi, Volta peut renvoyer le message de bienvenue sans répéter l’activation ni le paiement. La réception des commandes s’ouvre après la préparation de la boutique.' },
    pt: { title: 'A adesão em três emails', message: 'Receberá a candidatura, o contrato para assinar e pagar e as boas-vindas com o acesso ao seu negócio. Se o envio das boas-vindas falhar, a Volta pode reenviá-las sem repetir a ativação nem o pagamento. A receção de pedidos abre depois de preparar a loja.' },
  },
};

export const onboardingClosureAnnouncementDraft = {
  id: 'onboarding-payment-signature-2026-10', revision: 1, category: 'improvement', severity: 'info',
  title: 'Precio del POS y cierre de incorporación',
  message: 'En Global Manager, abre Onboarding para definir la tarifa de nuevas altas y preparar la oferta de cada comercio. Revisa precio, disponibilidad y entrega; el cliente acepta las condiciones, paga y después firma.',
  detail: 'El renting admite 36 mensualidades con transmisión final del POS. Cada oferta conserva sus importes. El pago debe confirmarse antes de la firma; las cancelaciones y devoluciones se consultan en el expediente.',
  translations: {
    en: { title: 'POS pricing and onboarding completion', message: 'In Global Manager, open Onboarding to set the price for new applications and prepare each merchant’s offer. Check pricing, availability and delivery; the merchant accepts the terms, pays, then signs.', detail: 'Rental plans support 36 monthly payments with final ownership transfer. Each offer keeps its agreed amounts. Payment must be confirmed before signing; cancellations and refunds are tracked in the application.' },
    it: { title: 'Prezzo del POS e completamento dell’adesione', message: 'In Global Manager, apri Onboarding per impostare il prezzo delle nuove richieste e preparare l’offerta di ogni commerciante. Verifica prezzo, disponibilità e consegna; il cliente accetta le condizioni, paga e poi firma.', detail: 'Il noleggio prevede 36 rate mensili con trasferimento finale della proprietà del POS. Ogni offerta conserva i propri importi. Il pagamento deve essere confermato prima della firma; annullamenti e rimborsi sono visibili nella pratica.' },
    fr: { title: 'Prix du POS et finalisation de l’inscription', message: 'Dans Global Manager, ouvrez Onboarding pour définir le prix des nouvelles demandes et préparer l’offre de chaque commerçant. Vérifiez le prix, la disponibilité et la livraison ; le client accepte les conditions, paie puis signe.', detail: 'La location prévoit 36 mensualités avec transfert final de propriété du POS. Chaque offre conserve ses montants. Le paiement doit être confirmé avant la signature ; annulations et remboursements sont suivis dans le dossier.' },
    pt: { title: 'Preço do POS e conclusão da adesão', message: 'No Global Manager, abra Onboarding para definir o preço das novas candidaturas e preparar a oferta de cada comerciante. Verifique preço, disponibilidade e entrega; o cliente aceita as condições, paga e depois assina.', detail: 'O renting prevê 36 mensalidades com transferência final da propriedade do POS. Cada oferta conserva os seus valores. O pagamento deve ser confirmado antes da assinatura; cancelamentos e reembolsos são acompanhados no processo.' },
  },
};

// Published after verifying the coordinated backend/storefront release on 5 October 2026.
export const onboardingDefaultsAnnouncementDraft = {
  id: 'onboarding-shared-defaults-2026-10', revision: 1, category: 'improvement', severity: 'info',
  title: 'Tarifas y ofertas de incorporación más claras',
  message: 'Configura las tarifas vigentes del POS y SMS desde Onboarding. El contrato se genera con los datos y la elección del comercio. El primer correo presenta las tres modalidades del POS. Los SMS son una herramienta disponible de uso opcional, con recargas por separado: el proceso explica la tarifa vigente y los paquetes, sin casilla de contratación ni recarga obligatoria. El contrato describe el servicio sin fijar un precio permanente.',
  translations: {
    en: { title: 'Clearer onboarding prices and offers', message: 'Set current POS and SMS prices in Onboarding. The contract is generated from the merchant’s details and selection. The first email presents the three POS options. SMS is an available tool with optional usage and separate top-ups: onboarding explains current prices and packages, without an activation checkbox or mandatory top-up. The contract describes the service without fixing a permanent price.' },
    it: { title: 'Tariffe e offerte di adesione più chiare', message: 'Configura tariffe vigenti di POS e SMS in Onboarding. Il contratto viene generato dai dati e dalla scelta del commerciante. La prima email presenta le tre opzioni del POS. Gli SMS sono uno strumento disponibile di uso facoltativo, con ricariche separate: il processo spiega tariffe e pacchetti vigenti, senza casella di attivazione né ricarica obbligatoria. Il contratto descrive il servizio senza fissare un prezzo permanente.' },
    fr: { title: 'Des tarifs et offres d’inscription plus clairs', message: 'Configurez les tarifs actuels du POS et des SMS dans Onboarding. Le contrat est généré à partir des données et du choix du commerçant. Le premier email présente les trois options du POS. Les SMS sont un outil disponible à usage facultatif, avec des recharges séparées : le parcours explique les tarifs et forfaits actuels, sans case d’activation ni recharge obligatoire. Le contrat décrit le service sans fixer de prix permanent.' },
    pt: { title: 'Tarifas e propostas de adesão mais claras', message: 'Configure as tarifas vigentes do POS e SMS em Onboarding. O contrato é gerado a partir dos dados e da escolha do comerciante. O primeiro email apresenta as três modalidades do POS. Os SMS são uma ferramenta disponível de uso opcional, com recargas separadas: o processo explica as tarifas e os pacotes vigentes, sem caixa de ativação nem recarga obrigatória. O contrato descreve o serviço sem fixar um preço permanente.' },
  },
};

// Publish by replacing the prior closure announcement only once both services are available.
export const onboardingSignatureFirstAnnouncementDraft = {
  id: 'onboarding-payment-signature-2026-10', revision: 2, category: 'improvement', severity: 'info',
  title: 'Revisa, envía el correo y completa el alta con el pago',
  message: 'Desde la revisión de Onboarding, comprueba los datos, los documentos y el contrato generado y pulsa Enviar correo de pago. El comercio firma primero y paga después. Al confirmarse el cobro se prepara el alta y se envían automáticamente el acceso, el QR y las instrucciones.',
  detail: 'Los importes se recuperan de la elección del comercio. Los SMS siguen disponibles mediante recargas opcionales por separado. Los contratos anteriores conservan sus condiciones.',
  translations: {
    en: { title: 'Review, send the email and activate after payment', message: 'In Onboarding review, check the details, documents and generated contract, then send the payment email. The merchant signs first and pays next. Confirmed payment triggers activation and automatically sends access, the QR code and instructions.', detail: 'Amounts come from the merchant’s saved selection. SMS remains available through optional separate top-ups. Previous contracts retain their terms.' },
    it: { title: 'Verifica, invia l’email e attiva dopo il pagamento', message: 'Nella revisione di Onboarding, controlla dati, documenti e contratto generato, quindi invia l’email di pagamento. Il commerciante firma prima e paga dopo. La conferma del pagamento avvia l’attivazione e l’invio automatico di accesso, codice QR e istruzioni.', detail: 'Gli importi derivano dalla scelta salvata del commerciante. Gli SMS restano disponibili tramite ricariche facoltative separate. I contratti precedenti conservano le proprie condizioni.' },
    fr: { title: 'Vérifiez, envoyez l’email et activez après paiement', message: 'Dans la révision Onboarding, vérifiez les données, les documents et le contrat généré, puis envoyez l’email de paiement. Le commerçant signe avant de payer. La confirmation du paiement déclenche l’activation et l’envoi automatique de l’accès, du code QR et des instructions.', detail: 'Les montants proviennent du choix enregistré du commerçant. Les SMS restent disponibles via des recharges facultatives séparées. Les contrats précédents conservent leurs conditions.' },
    pt: { title: 'Reveja, envie o email e ative após o pagamento', message: 'Na revisão de Onboarding, confira os dados, documentos e contrato gerado e envie o email de pagamento. O comerciante assina primeiro e paga depois. A confirmação do pagamento inicia a ativação e o envio automático do acesso, código QR e instruções.', detail: 'Os valores vêm da escolha guardada do comerciante. Os SMS continuam disponíveis através de recargas opcionais separadas. Os contratos anteriores mantêm as suas condições.' },
  },
};

// Published after both services and the customer-selected rental tariff were verified.
export const onboardingRentalTermAnnouncementDraft = {
  id: 'onboarding-commercial-2026-10', revision: 2, category: 'improvement', severity: 'info',
  title: 'Elige el plazo de tu renting, hasta 36 meses',
  message: 'En las nuevas solicitudes puedes elegir el número de mensualidades del renting. La cuota se calcula con el precio del POS y el plazo elegido; verás la cuota y el total antes de enviar. El contrato y el primer pago conservan tu elección.',
  detail: 'El plazo empieza con la entrega operativa. El POS pasa a ser tuyo al finalizar el plazo elegido y completar todos los pagos, sin pago residual. Las solicitudes y contratos anteriores conservan sus condiciones.',
  translations: {
    en: { title: 'Choose your rental term, up to 36 months', message: 'New applications let you choose the number of monthly rental payments. The installment is calculated from the POS price and selected term; you can review it and the total before submitting. The contract and first payment keep your selection.', detail: 'The term starts when the POS is delivered ready for use. Ownership transfers after the selected term and all payments are complete, with no residual payment. Existing applications and contracts retain their terms.' },
    it: { title: 'Scegli la durata del noleggio, fino a 36 mesi', message: 'Nelle nuove richieste puoi scegliere il numero di rate mensili del noleggio. La rata si calcola dal prezzo del POS e dalla durata scelta; vedrai rata e totale prima dell’invio. Il contratto e il primo pagamento rispettano la tua scelta.', detail: 'Il periodo inizia dalla consegna operativa. Il POS diventa tuo al termine del periodo scelto e dopo tutti i pagamenti, senza importo residuo. Le richieste e i contratti precedenti conservano le proprie condizioni.' },
    fr: { title: 'Choisissez votre durée de location, jusqu’à 36 mois', message: 'Les nouvelles demandes permettent de choisir le nombre de mensualités. Le montant est calculé selon le prix du POS et la durée choisie ; vous voyez la mensualité et le total avant l’envoi. Le contrat et le premier paiement conservent votre choix.', detail: 'La durée commence à la livraison opérationnelle. Le POS vous appartient à la fin de la durée choisie et après tous les paiements, sans montant résiduel. Les demandes et contrats précédents conservent leurs conditions.' },
    pt: { title: 'Escolha o prazo do renting, até 36 meses', message: 'Nas novas candidaturas pode escolher o número de mensalidades do renting. A prestação é calculada com o preço do POS e o prazo escolhido; verá a prestação e o total antes de enviar. O contrato e o primeiro pagamento mantêm a sua escolha.', detail: 'O prazo começa na entrega operacional. O POS passa a ser seu no fim do prazo escolhido e após todos os pagamentos, sem valor residual. As candidaturas e contratos anteriores mantêm as suas condições.' },
  },
};

backofficeAnnouncements.push(...[
  { ...simpleBackofficeAccessAnnouncementDraft, publishedAt: '2026-10-06T10:35:24.201Z' }, storeReceptionAnnouncementDraft,
  { ...onboardingFinancedRentalAnnouncementDraft, publishedAt: '2026-10-07T08:19:00.000Z' }, { ...onboardingSignatureFirstAnnouncementDraft, publishedAt: '2026-10-06T09:54:15.000Z' },
  { ...onboardingEmailsAnnouncementDraft, publishedAt: '2026-10-06T09:54:15.000Z' },
].map(announcement => ({ ...announcement,
  publishedAt: announcement.publishedAt || '2026-10-05T09:50:00.000Z', expiresAt: '2027-01-05T09:50:00.000Z',
})));

backofficeAnnouncements.push({ ...onboardingDefaultsAnnouncementDraft,
  publishedAt: '2026-10-05T11:18:00.000Z', expiresAt: '2027-01-05T11:18:00.000Z',
});

backofficeAnnouncements.push({ ...simpleStoreListAnnouncementDraft, publishedAt: '2026-10-06T10:42:00.344Z', expiresAt: '2027-01-06T23:59:59.000Z' });
backofficeAnnouncements.push({ ...onboardingSimpleEmailAnnouncementDraft, publishedAt: '2026-10-07T08:19:00.000Z', expiresAt: '2027-01-07T23:59:59.000Z' });
backofficeAnnouncements.push({ ...onboardingPresentationAnnouncementDraft, publishedAt: '2026-10-07T08:40:00.000Z', expiresAt: '2027-01-07T23:59:59.000Z' });
// Draft: activate only after the backend and storefront improvements are deployed together.
export const orderCommunicationAndStoreSelectionAnnouncementDraft = {
  id: 'order-communication-store-selection-2026-10', revision: 1, category: 'improvement', severity: 'info',
  title: 'Pedidos más fáciles de identificar y recoger',
  message: 'Los avisos de pedidos web muestran el mismo número corto del POS. Al elegir una ciudad con una sola tienda, el cliente entra directamente; si hay varias, elige por nombre y dirección. Con una única tienda, el acceso también es directo, conservando la comprobación de cobertura para reparto.',
  detail: 'El mismo código corto aparece en Movimientos y sus tickets, Finanzas y sus CSV, Repetir pedido y las valoraciones. En Movimientos puedes buscar por el código corto o por el completo. Los pedidos antiguos conservan su referencia.',
  translations: {
    en: { title: 'Orders that are easier to identify and collect', message: 'Web order notifications show the same short number as the POS. Choosing a city with one store opens it directly; with several stores, customers choose by name and address. A business with one store also opens directly, while delivery coverage checks remain in place.', detail: 'The same short code appears in Movements and its tickets, Finance and its CSV exports, Repeat order and reviews. In Movements you can search by either the short or full code. Older orders retain their reference.' },
    it: { title: 'Ordini più facili da identificare e ritirare', message: 'Gli avvisi degli ordini web mostrano lo stesso numero breve del POS. Scegliendo una città con un solo negozio si entra direttamente; con più negozi si sceglie per nome e indirizzo. Anche un’attività con un solo negozio offre accesso diretto, mantenendo la verifica della copertura per la consegna.', detail: 'Lo stesso codice breve appare in Movimenti e nei relativi ticket, in Finanze e nei CSV, in Ripeti ordine e nelle recensioni. In Movimenti puoi cercare il codice breve o completo. Gli ordini precedenti conservano il proprio riferimento.' },
    fr: { title: 'Des commandes plus faciles à identifier et à retirer', message: 'Les notifications des commandes web affichent le même numéro court que le POS. Choisir une ville avec un seul magasin ouvre directement celui-ci ; avec plusieurs magasins, le client choisit par nom et adresse. L’accès est aussi direct pour une enseigne avec un seul magasin, tout en conservant la vérification de la zone de livraison.', detail: 'Le même code court apparaît dans Mouvements et ses tickets, dans Finances et ses CSV, dans Commander à nouveau et dans les avis. Dans Mouvements, la recherche accepte le code court ou complet. Les anciennes commandes conservent leur référence.' },
    pt: { title: 'Pedidos mais fáceis de identificar e levantar', message: 'Os avisos de pedidos online mostram o mesmo número curto do POS. Ao escolher uma cidade com uma única loja, o cliente entra diretamente; se houver várias, escolhe pelo nome e morada. Um negócio com uma única loja também tem acesso direto, mantendo a verificação de cobertura para entrega.', detail: 'O mesmo código curto aparece em Movimentos e nos respetivos tickets, em Finanças e nos CSV, em Repetir pedido e nas avaliações. Em Movimentos pode pesquisar pelo código curto ou completo. Os pedidos antigos mantêm a referência.' },
  },
};
// Draft: publish only after backend activation and the corresponding POS release.
export const posPerformanceAnnouncementDraft = {
  id: 'pos-performance-outlook-2026-10', revision: 1, category: 'improvement', severity: 'info',
  title: 'Avisos anticipados y mejoras del POS',
  message: 'Consulta los festivos cargados con tres días de antelación y la previsión meteorológica de los próximos tres días. Los avisos muestran la fecha completa y no modifican horarios ni cierres.',
  detail: 'El POS reduce consultas repetidas, permite cambiar elementos distintos del inventario mientras guarda y muestra con más claridad el estado de las actualizaciones. Requiere la nueva versión del POS.',
  translations: {
    en: { title: 'Advance notices and POS improvements', message: 'View loaded public holidays three days ahead and the weather forecast for the next three days. Notices show the full date and do not change opening hours or closures.', detail: 'The POS reduces repeated requests, lets you change different inventory items while saving and explains update status more clearly. Requires the new POS version.' },
    it: { title: 'Avvisi anticipati e miglioramenti del POS', message: 'Consulta le festività caricate con tre giorni di anticipo e le previsioni meteo dei prossimi tre giorni. Gli avvisi mostrano la data completa e non modificano orari o chiusure.', detail: 'Il POS riduce le richieste ripetute, permette di modificare articoli diversi durante il salvataggio e chiarisce lo stato degli aggiornamenti. Richiede la nuova versione del POS.' },
    fr: { title: 'Alertes anticipées et améliorations du POS', message: 'Consultez les jours fériés chargés trois jours à l’avance et les prévisions météo des trois prochains jours. Les avis affichent la date complète sans modifier les horaires ni les fermetures.', detail: 'Le POS réduit les requêtes répétées, permet de modifier différents articles pendant l’enregistrement et clarifie l’état des mises à jour. Nécessite la nouvelle version du POS.' },
    pt: { title: 'Avisos antecipados e melhorias do POS', message: 'Consulte os feriados carregados com três dias de antecedência e a previsão meteorológica dos próximos três dias. Os avisos mostram a data completa e não alteram horários nem encerramentos.', detail: 'O POS reduz pedidos repetidos, permite alterar artigos diferentes enquanto guarda e esclarece o estado das atualizações. Requer a nova versão do POS.' },
  },
};
export { pizzaSpatialAnnouncementDraft, pizzaWorkbenchAnnouncementDraft, categoryBasePricingAnnouncementDraft };

// Published after backend and storefront production verification on 16 October 2026.
backofficeAnnouncements.push(...[pizzaSpatialAnnouncementDraft, pizzaWorkbenchAnnouncementDraft, categoryBasePricingAnnouncementDraft].map(announcement => ({
  ...announcement, publishedAt: '2026-10-16T11:18:11.416Z', expiresAt: '2027-01-16T23:59:59.000Z',
})));

// Storefront a4d4360 verified in production on 17 October 2026.
backofficeAnnouncements.push({
  ...pizzaSauceLayersAnnouncementDraft,
  publishedAt: '2026-10-17T09:12:24.992Z', expiresAt: '2027-01-17T23:59:59.000Z',
});

backofficeAnnouncements.push({
  ...checkoutModeConfirmationAnnouncementDraft,
  publishedAt: '2026-10-20T11:25:49.511Z', expiresAt: '2027-01-20T23:59:59.000Z',
});

// Both applications, the migration and the six active packages were verified first.
backofficeAnnouncements.push({
  ...foodPackagesAnnouncementDraft,
  publishedAt: '2026-10-24T10:26:17.000Z', expiresAt: '2027-01-24T23:59:59.000Z',
});
export const onboardingCancellationConfirmationAnnouncement = {
  id: 'onboarding-cancellation-confirmation-2026-10', revision: 1, category: 'improvement', severity: 'info',
  title: 'Confirmación antes de cancelar el alta',
  message: 'El enlace de contratación pide confirmar antes de solicitar una cancelación. Volver al contrato permite continuar sin bloquear la firma ni el pago.',
  translations: {
    en: { title: 'Confirmation before cancelling onboarding', message: 'The contract link asks for confirmation before requesting cancellation. Return to the contract to continue without blocking signature or payment.' },
    it: { title: 'Conferma prima di annullare l’adesione', message: 'Il link del contratto richiede una conferma prima di chiedere l’annullamento. Tornando al contratto puoi continuare senza bloccare la firma o il pagamento.' },
    fr: { title: 'Confirmation avant d’annuler l’inscription', message: 'Le lien du contrat demande une confirmation avant toute demande d’annulation. Revenir au contrat permet de continuer sans bloquer la signature ni le paiement.' },
    pt: { title: 'Confirmação antes de cancelar a adesão', message: 'A ligação do contrato pede confirmação antes de solicitar o cancelamento. Voltar ao contrato permite continuar sem bloquear a assinatura nem o pagamento.' },
  },
};
// Storefront 4180aee is available; the server enforces the same confirmation.
backofficeAnnouncements.push({ ...onboardingCancellationConfirmationAnnouncement,
  publishedAt: '2026-10-24T10:57:43.000Z', expiresAt: '2027-01-24T23:59:59.000Z' });

// Backend 1c42077 verified; POS 0.3.25 assigned to SUNMI V3 001, 002 and 003.
backofficeAnnouncements.push({ ...posProductInventoryAnnouncementDraft,
  publishedAt: '2026-10-27T11:20:43.081Z', expiresAt: '2027-01-27T23:59:59.000Z' });

// Backend, storefront and POS 0.3.26 verified before publication.
backofficeAnnouncements.push({ ...posPerformanceAnnouncementDraft,
  publishedAt: '2026-10-28T10:16:12.405Z', expiresAt: '2027-01-28T23:59:59.000Z' });

// POS weather/holiday panel is available on the web and through APK 0.3.27.
backofficeAnnouncements.push({ ...posDayOutlookAnnouncementDraft,
  publishedAt: "2026-10-29T12:41:00.554Z", expiresAt: "2027-01-29T23:59:59.000Z" });

// Storefront 70f8888 and backend 24a8557 verified in production.
// POS 0.3.28 is available to the authorized terminal network and on the web.
backofficeAnnouncements.push(...[storefrontModesAnnouncementDraft, posCompactNoticesAnnouncementDraft].map(announcement => ({
  ...announcement, publishedAt: '2026-10-30T09:20:21.362Z', expiresAt: '2027-01-30T23:59:59.000Z',
})));

// Backend and storefront verified; POS 0.3.29 assigned to all three authorized terminals.
backofficeAnnouncements.push({ ...attendanceAnnouncementDraft,
  publishedAt: '2026-12-08T12:15:05.000Z', expiresAt: '2027-03-08T23:59:59.000Z' });

// Storefront a72cf5d verified in production, including the shipping-only summary.
backofficeAnnouncements.push({ ...deliveryCouponPickupAnnouncementDraft,
  publishedAt: '2026-12-09T11:02:30.000Z', expiresAt: '2027-03-09T23:59:59.000Z' });

// Storefront e871e55 and backend d30f9cc deployed successfully; production bundle verified.
backofficeAnnouncements.push({ ...directDeliveryTokenCreationAnnouncementDraft,
  publishedAt: '2026-12-10T11:05:08.000Z', expiresAt: '2027-03-10T23:59:59.000Z' });

// Storefront d028250 and backend 216abe1 verified in production, including the closed-store return to cart.
backofficeAnnouncements.push({ ...closedStoreDeliveryAnnouncementDraft,
  publishedAt: '2026-12-10T11:49:30.000Z', expiresAt: '2027-03-10T23:59:59.000Z' });
// Backend 1c781e7 and storefront 339a48d verified in production on 2026-12-11.
export const storefrontCheckoutContextAnnouncementDraft = {
  id: 'storefront-checkout-context-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Carrito por tienda y pago confirmado',
  message: 'Al cambiar de restaurante o tienda, se recupera su propio carrito. El resultado del pago se muestra solo después de comprobarlo con Stripe y con el pedido correspondiente.',
  detail: 'Si el retorno del pago está incompleto o no se puede confirmar, el carrito se conserva. Si el cliente ya pagó, debe revisar su enlace de seguimiento antes de volver a pagar. No necesitas volver a configurar marcas, precios ni horarios.',
  translations: {
    en: { title: 'Store-specific carts and confirmed payments', message: 'Switching restaurants or stores restores that store’s own cart. Payment success is shown only after verification with Stripe and the matching order.', detail: 'If the payment return is incomplete or cannot be confirmed, the cart is kept. Customers who have already paid should check their tracking link before paying again. You do not need to configure brands, prices or opening hours again.' },
    it: { title: 'Carrello per negozio e pagamento confermato', message: 'Cambiando ristorante o punto vendita viene recuperato il relativo carrello. Il pagamento risulta riuscito solo dopo la verifica con Stripe e con l’ordine corrispondente.', detail: 'Se il ritorno dal pagamento è incompleto o non può essere confermato, il carrello viene conservato. Chi ha già pagato deve controllare il link di tracciamento prima di pagare di nuovo. Non occorre riconfigurare marchi, prezzi o orari.' },
    fr: { title: 'Panier par boutique et paiement confirmé', message: 'Changer de restaurant ou de boutique restaure son propre panier. Le paiement est indiqué comme réussi seulement après vérification auprès de Stripe et de la commande correspondante.', detail: 'Si le retour du paiement est incomplet ou ne peut pas être confirmé, le panier est conservé. Un client ayant déjà payé doit consulter son lien de suivi avant de payer à nouveau. Vous n’avez pas à reconfigurer les marques, prix ou horaires.' },
    pt: { title: 'Carrinho por loja e pagamento confirmado', message: 'Ao mudar de restaurante ou loja, é recuperado o respetivo carrinho. O pagamento só é apresentado como concluído após verificação com a Stripe e com o pedido correspondente.', detail: 'Se o regresso do pagamento estiver incompleto ou não puder ser confirmado, o carrinho é mantido. Quem já pagou deve consultar o link de acompanhamento antes de pagar novamente. Não é necessário voltar a configurar marcas, preços ou horários.' },
  },
};
// Published after verifying the coordinated storefront navigation release.
export const storefrontNavigationAnnouncementDraft = {
  id: 'storefront-navigation-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Más claridad al pedir online',
  message: 'El cliente ve la disponibilidad antes de empezar, mantiene a la vista dónde recibirá el pedido y puede abrir su carrito con «Ver pedido», con cantidad y total visibles.',
  detail: 'Se reutilizan los horarios, pausas, marca, moneda y modalidades que ya has configurado. No necesitas configurar otra vez cada tienda. La disponibilidad se comprueba de nuevo antes del pago.',
  translations: {
    en: { title: 'Clearer online ordering', message: 'Customers see availability before starting, keep their order destination in view and open their cart with “View order”, with quantity and total visible.', detail: 'Your existing opening hours, pauses, brand, currency and fulfilment methods are reused. You do not need to configure each store again. Availability is checked again before payment.' },
    it: { title: 'Ordini online più chiari', message: 'Il cliente vede la disponibilità prima di iniziare, mantiene visibile la destinazione e apre il carrello con “Vedi ordine”, con quantità e totale sempre visibili.', detail: 'Vengono riutilizzati orari, pause, marchio, valuta e modalità già configurati. Non occorre riconfigurare ogni negozio. La disponibilità viene verificata di nuovo prima del pagamento.' },
    fr: { title: 'Des commandes en ligne plus claires', message: 'Le client voit la disponibilité avant de commencer, garde la destination visible et ouvre son panier avec « Voir la commande », avec la quantité et le total affichés.', detail: 'Les horaires, pauses, marque, devise et modes de remise déjà configurés sont réutilisés. Inutile de reconfigurer chaque boutique. La disponibilité est revérifiée avant le paiement.' },
    pt: { title: 'Pedidos online mais claros', message: 'O cliente vê a disponibilidade antes de começar, mantém o destino visível e abre o carrinho com «Ver pedido», com quantidade e total visíveis.', detail: 'São reutilizados os horários, pausas, marca, moeda e modalidades já configurados. Não precisa de configurar novamente cada loja. A disponibilidade é verificada novamente antes do pagamento.' },
  },
};
// Published after verifying configured currencies in production menu and cart.
export const storefrontCurrencyAnnouncementDraft = {
  id: 'storefront-configured-currency-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Tu moneda en la carta y el carrito',
  message: 'Los precios, extras, descuentos, gastos de envío y totales del storefront muestran la moneda que ya tiene configurada tu negocio. El carrito y «Ver pedido» usan el mismo formato.',
  detail: 'No necesitas configurar otra moneda por tienda. Los importes se mantienen: esta mejora no convierte precios ni activa nuevos métodos de pago.',
  translations: {
    en: { title: 'Your currency in the menu and cart', message: 'Storefront prices, extras, discounts, delivery fees and totals display the currency already configured for your business. The cart and “View order” use the same format.', detail: 'You do not need to configure another currency per store. Amounts stay the same: this improvement does not convert prices or enable new payment methods.' },
    it: { title: 'La tua valuta nel menu e nel carrello', message: 'Prezzi, extra, sconti, spese di consegna e totali dello storefront mostrano la valuta già configurata per la tua attività. Il carrello e “Vedi ordine” usano lo stesso formato.', detail: 'Non serve configurare un’altra valuta per ogni negozio. Gli importi restano invariati: questa miglioria non converte i prezzi né attiva nuovi metodi di pagamento.' },
    fr: { title: 'Votre devise dans la carte et le panier', message: 'Les prix, suppléments, réductions, frais de livraison et totaux du storefront affichent la devise déjà configurée pour votre établissement. Le panier et « Voir la commande » utilisent le même format.', detail: 'Inutile de configurer une autre devise par boutique. Les montants restent identiques : cette amélioration ne convertit pas les prix et n’active pas de nouveaux moyens de paiement.' },
    pt: { title: 'A sua moeda na ementa e no carrinho', message: 'Preços, extras, descontos, despesas de entrega e totais do storefront mostram a moeda já configurada para o seu negócio. O carrinho e «Ver pedido» usam o mesmo formato.', detail: 'Não precisa de configurar outra moeda por loja. Os valores mantêm-se: esta melhoria não converte preços nem ativa novos métodos de pagamento.' },
  },
};
backofficeAnnouncements.push({ ...storefrontCheckoutContextAnnouncementDraft,
  publishedAt: '2026-12-11T09:36:38.000Z', expiresAt: '2027-03-11T23:59:59.000Z' });
backofficeAnnouncements.push({ ...storefrontNavigationAnnouncementDraft,
  publishedAt: '2026-12-11T10:21:14.000Z', expiresAt: '2027-03-11T23:59:59.000Z' });
backofficeAnnouncements.push({ ...storefrontCurrencyAnnouncementDraft,
  publishedAt: '2026-12-11T10:56:31.000Z', expiresAt: '2027-03-11T23:59:59.000Z' });
// Published after verifying storefront 3bf9184 in production.
export const storefrontProductNavigationAnnouncementDraft = {
  id: 'storefront-product-navigation-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Más claridad al elegir productos',
  message: '«Volver al menú» cierra la selección sin añadir al pedido. «Añadir» muestra el importe y confirma qué producto se ha incorporado al carrito.',
  detail: 'También se aclaran las selecciones pendientes en promociones y pizzas personalizadas. Se reutilizan el catálogo, los extras, los precios y la moneda de tu negocio; no necesitas configurar nada de nuevo.',
  translations: {
    en: { title: 'Clearer product selection', message: '“Back to menu” closes the selection without adding to the order. “Add” shows the amount and confirms which product was added to the cart.', detail: 'Missing selections in promotions and custom pizzas are also clearer. Your existing catalog, extras, prices and currency are reused; no new setup is needed.' },
    it: { title: 'Scelta dei prodotti più chiara', message: '«Torna al menu» chiude la selezione senza aggiungere all’ordine. «Aggiungi» mostra l’importo e conferma quale prodotto è stato inserito nel carrello.', detail: 'Sono più chiare anche le scelte mancanti nelle promozioni e nelle pizze personalizzate. Si riutilizzano catalogo, extra, prezzi e valuta della tua attività, senza nuove configurazioni.' },
    fr: { title: 'Un choix de produits plus clair', message: '«Retour à la carte» ferme la sélection sans ajouter à la commande. «Ajouter» affiche le montant et confirme quel produit a été ajouté au panier.', detail: 'Les choix manquants dans les promotions et les pizzas personnalisées sont également plus clairs. Le catalogue, les suppléments, les prix et la devise de votre établissement sont réutilisés, sans nouvelle configuration.' },
    pt: { title: 'Escolha de produtos mais clara', message: '«Voltar à ementa» fecha a seleção sem adicionar ao pedido. «Adicionar» mostra o valor e confirma qual produto foi adicionado ao carrinho.', detail: 'As escolhas em falta nas promoções e pizzas personalizadas também ficam mais claras. São reutilizados o catálogo, os extras, os preços e a moeda do seu negócio, sem novas configurações.' },
  },
};
backofficeAnnouncements.push({ ...storefrontProductNavigationAnnouncementDraft,
  publishedAt: '2026-12-11T11:28:42.000Z', expiresAt: '2027-03-11T23:59:59.000Z' });

// Published after verifying PAG-02 in both deployments and hosted Stripe Checkout.
export const storefrontPaymentIdentityAnnouncementDraft = {
  id: 'storefront-payment-identity-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Tu pizzería también en el pago',
  message: 'El cliente reconoce el nombre de tu negocio al revisar el pedido y pagar online. Se aclara que Volta gestiona el cobro y después liquida al restaurante.',
  detail: 'Se reutiliza el nombre que ya has configurado. No necesitas duplicar datos ni conectar otra cuenta de pago. Los términos identifican a la plataforma con los mismos datos del contrato de adhesión.',
  translations: {
    en: { title: 'Your pizzeria at payment too', message: 'Customers see your business name when reviewing their order and paying online. The checkout explains that Volta collects payment and then settles with the restaurant.', detail: 'Your existing business name is reused. You do not need duplicate settings or another payment account. The terms identify the platform using the same details as the commercial agreement.' },
    it: { title: 'La tua pizzeria anche nel pagamento', message: 'Il cliente riconosce il nome della tua attività nel riepilogo e nel pagamento online. Si chiarisce che Volta incassa e poi liquida al ristorante.', detail: 'Viene riutilizzato il nome già configurato, senza duplicare dati né collegare un altro conto. Le condizioni identificano la piattaforma con gli stessi dati del contratto di adesione.' },
    fr: { title: 'Votre pizzeria aussi lors du paiement', message: 'Le client retrouve le nom de votre établissement dans le récapitulatif et le paiement en ligne. Il est précisé que Volta encaisse puis reverse au restaurant.', detail: 'Le nom déjà configuré est réutilisé, sans données en double ni autre compte de paiement. Les conditions identifient la plateforme avec les mêmes informations que le contrat d’adhésion.' },
    pt: { title: 'A sua pizzaria também no pagamento', message: 'O cliente reconhece o nome do seu negócio ao rever o pedido e pagar online. Fica claro que a Volta recebe o pagamento e depois liquida ao restaurante.', detail: 'É reutilizado o nome já configurado, sem duplicar dados nem ligar outra conta de pagamento. Os termos identificam a plataforma com os mesmos dados do contrato de adesão.' },
  },
};
backofficeAnnouncements.push({ ...storefrontPaymentIdentityAnnouncementDraft,
  publishedAt: '2026-12-11T11:45:32.000Z', expiresAt: '2027-03-11T23:59:59.000Z' });

// Published after verifying ENT-03 in production, including the stores without hours.
export const storefrontMissingHoursAnnouncementDraft = {
  id:'storefront-missing-hours-2026-12', revision:1, category:'improvement', severity:'info',
  title:'Horarios confirmados antes de recibir pedidos',
  message:'Si una tienda no tiene franjas horarias válidas, su carta sigue visible pero no admite pedidos inmediatos ni programados. Ya no se ofrecen horarios de respaldo.',
  detail:'Guarda las franjas reales en Horarios de esa tienda, en el backoffice. Se reutiliza esa configuración y se respetan los cierres y las pausas; no necesitas crear otros horarios.',
  translations:{
    en:{title:'Confirmed hours before accepting orders',message:'If a store has no valid opening hours, its menu stays visible but immediate and scheduled orders are unavailable. Fallback hours are no longer offered.',detail:'Save the store’s actual opening hours in Hours in the backoffice. That existing configuration is reused and closures and pauses are respected; no separate schedule is needed.'},
    it:{title:'Orari confermati prima di ricevere ordini',message:'Se un negozio non ha fasce orarie valide, il menu resta visibile ma non accetta ordini immediati o programmati. Non vengono più proposti orari di riserva.',detail:'Salva gli orari reali del negozio in Orari nel backoffice. Viene riutilizzata la configurazione esistente rispettando chiusure e pause, senza creare altri orari.'},
    fr:{title:'Des horaires confirmés avant de recevoir des commandes',message:'Sans créneaux valides, la carte reste visible mais la boutique ne reçoit pas de commandes immédiates ou programmées. Les horaires de remplacement ne sont plus proposés.',detail:'Enregistrez les horaires réels de la boutique dans Horaires du backoffice. Cette configuration est réutilisée en respectant les fermetures et pauses, sans créer un autre planning.'},
    pt:{title:'Horários confirmados antes de receber pedidos',message:'Se uma loja não tiver períodos válidos, a ementa continua visível, mas não aceita pedidos imediatos ou agendados. Deixam de ser apresentados horários de recurso.',detail:'Guarde os horários reais da loja em Horários no backoffice. A configuração existente é reutilizada, respeitando encerramentos e pausas, sem criar outros horários.'},
  },
};
backofficeAnnouncements.push({ ...storefrontMissingHoursAnnouncementDraft,
  publishedAt: '2026-12-11T12:16:29.000Z', expiresAt: '2027-03-11T23:59:59.000Z' });

// Published after verifying CFG-01 against the branding of all 11 businesses.
export const storefrontEntranceBrandingAnnouncementDraft = {
  id: 'storefront-entrance-branding-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Tu marca desde la entrada',
  message: 'La pantalla de entrada utiliza los colores y la tipografía de tu pizzería, además del nombre y el logo.',
  detail: 'Se reutiliza la marca ya configurada para el negocio, sin copiar datos ni crear otra personalización. Si faltan valores, se usan los predeterminados existentes; el texto conserva un contraste legible.',
  translations: {
    en: { title: 'Your brand from the entrance', message: 'The entrance screen uses your pizzeria’s colours and font, alongside its name and logo.', detail: 'Your existing business branding is reused, without copying data or creating separate settings. Missing values use the existing defaults, and text keeps readable contrast.' },
    it: { title: 'Il tuo marchio fin dall’ingresso', message: 'La schermata di ingresso usa i colori e il carattere della tua pizzeria, oltre al nome e al logo.', detail: 'Viene riutilizzato il marchio già configurato per l’attività, senza copiare dati né creare impostazioni separate. I valori mancanti usano le impostazioni predefinite esistenti e il testo mantiene un contrasto leggibile.' },
    fr: { title: 'Votre marque dès l’entrée', message: 'L’écran d’entrée utilise les couleurs et la police de votre pizzeria, avec son nom et son logo.', detail: 'L’identité déjà configurée pour votre établissement est réutilisée, sans copier de données ni créer de réglages séparés. Les valeurs manquantes utilisent les paramètres par défaut existants et le texte reste lisible.' },
    pt: { title: 'A sua marca desde a entrada', message: 'O ecrã de entrada utiliza as cores e o tipo de letra da sua pizzaria, além do nome e do logótipo.', detail: 'É reutilizada a marca já configurada para o negócio, sem copiar dados nem criar configurações separadas. Os valores em falta usam as predefinições existentes e o texto mantém um contraste legível.' },
  },
};
backofficeAnnouncements.push({ ...storefrontEntranceBrandingAnnouncementDraft,
  publishedAt: '2026-12-11T12:53:04.000Z', expiresAt: '2027-03-11T23:59:59.000Z' });

// ENT-04 verified on MyCrushPizza and Magic Pizza.
export const storefrontOptionalAddressAnnouncementDraft = {
  id: 'storefront-optional-address-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Complemento de dirección opcional',
  message: 'El cliente puede continuar sin indicar piso, puerta o casa. Si añade ese detalle, se conserva en la dirección del pedido.',
  detail: 'La dirección principal sigue siendo necesaria y se mantienen las comprobaciones y reglas de reparto de cada tienda. Se reutiliza el campo existente; no necesitas configurar nada de nuevo.',
  translations: {
    en: { title: 'Optional address details', message: 'Customers can continue without entering a floor, door or house detail. If supplied, it stays with the order address.', detail: 'The main address is still required, and each store’s delivery checks and rules remain in place. The existing field is reused; no new setup is needed.' },
    it: { title: 'Dettagli aggiuntivi dell’indirizzo facoltativi', message: 'Il cliente può proseguire senza indicare piano, interno o dettagli della casa. Se inseriti, vengono conservati nell’indirizzo dell’ordine.', detail: 'L’indirizzo principale resta obbligatorio e vengono mantenuti i controlli e le regole di consegna di ogni negozio. Si riutilizza il campo esistente, senza nuove configurazioni.' },
    fr: { title: 'Complément d’adresse facultatif', message: 'Le client peut continuer sans préciser l’étage, la porte ou la maison. Si ce détail est fourni, il reste dans l’adresse de la commande.', detail: 'L’adresse principale reste obligatoire et les contrôles et règles de livraison de chaque boutique sont conservés. Le champ existant est réutilisé, sans nouvelle configuration.' },
    pt: { title: 'Complemento de morada opcional', message: 'O cliente pode continuar sem indicar andar, porta ou detalhes da casa. Se acrescentar esse detalhe, fica guardado na morada do pedido.', detail: 'A morada principal continua obrigatória e mantêm-se as verificações e regras de entrega de cada loja. É reutilizado o campo existente, sem novas configurações.' },
  },
};
backofficeAnnouncements.push({ ...storefrontOptionalAddressAnnouncementDraft,
  publishedAt: '2026-12-12T09:14:42.000Z', expiresAt: '2027-03-12T23:59:59.000Z' });

// ENT-05 verified with the keyboard in MyCrushPizza and Magic Pizza.
export const storefrontAddressSelectionAnnouncementDraft = {
  id: 'storefront-address-selection-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Elegir la dirección con el teclado',
  message: 'Enter selecciona la sugerencia resaltada. El cliente puede añadir el piso o la puerta y confirmar la dirección cuando esté lista. Se mantienen tus reglas de reparto.',
  translations: {
    en: { title: 'Choosing an address with the keyboard', message: 'Enter selects the highlighted suggestion. Customers can add a floor or door number and confirm the address when it is ready. Your delivery rules still apply.' },
    it: { title: 'Scegliere l’indirizzo con la tastiera', message: 'Invio seleziona il suggerimento evidenziato. Il cliente può aggiungere il piano o l’interno e confermare l’indirizzo quando è pronto. Le regole di consegna restano invariate.' },
    fr: { title: 'Choisir une adresse au clavier', message: 'Entrée sélectionne la suggestion en surbrillance. Le client peut ajouter l’étage ou la porte et confirmer l’adresse une fois chargée. Vos règles de livraison restent les mêmes.' },
    pt: { title: 'Escolher a morada com o teclado', message: 'A tecla Enter seleciona a sugestão destacada. O cliente pode acrescentar o andar ou a porta e confirmar a morada quando estiver pronta. Mantêm-se as suas regras de entrega.' },
  },
};
backofficeAnnouncements.push({ ...storefrontAddressSelectionAnnouncementDraft,
  publishedAt: '2026-12-12T09:30:30.000Z', expiresAt: '2027-03-12T23:59:59.000Z' });

// CON-02 verified on the public storefront.
export const storefrontLanguageAnnouncementDraft = {
  id: 'storefront-language-contact-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Compra en el idioma del navegador',
  message: 'La compra y el pago online usan español, inglés, italiano, francés o portugués. Revisa el país y la moneda de tu negocio. Los clientes pueden introducir teléfonos extranjeros con prefijo internacional.',
  translations: {
    en: { title: 'Checkout in the browser language', message: 'Ordering and online payment use Spanish, English, Italian, French or Portuguese. Check your business country and currency. Customers can enter foreign numbers with a country code.' },
    it: { title: 'Acquisto nella lingua del browser', message: 'Ordini e pagamenti online sono disponibili in spagnolo, inglese, italiano, francese o portoghese. Verifica il paese e la valuta della tua attività. Per i numeri esteri usa il prefisso internazionale.' },
    fr: { title: 'Commande dans la langue du navigateur', message: 'La commande et le paiement en ligne utilisent l’espagnol, l’anglais, l’italien, le français ou le portugais. Vérifiez le pays et la devise de votre établissement. Les numéros étrangers sont acceptés avec leur indicatif.' },
    pt: { title: 'Compra no idioma do navegador', message: 'Os pedidos e pagamentos online usam espanhol, inglês, italiano, francês ou português. Verifique o país e a moeda do negócio. Os clientes podem indicar números estrangeiros com indicativo internacional.' },
  },
};

backofficeAnnouncements.push({ ...storefrontLanguageAnnouncementDraft,
  publishedAt: '2026-12-12T10:04:27.396Z', expiresAt: '2027-03-12T23:59:59.000Z' });

backofficeAnnouncements.push({ ...storefrontFunnelAnnouncementDraft,
  publishedAt: '2026-12-12T22:49:59.450Z', expiresAt: '2027-03-12T23:59:59.000Z' });

backofficeAnnouncements.push({ ...storefrontServiceCloseAnnouncementDraft,
  publishedAt: '2026-12-12T23:19:30.656Z', expiresAt: '2027-03-13T23:59:59.000Z' });

backofficeAnnouncements.push({ ...storefrontMenuReturnAnnouncementDraft,
  publishedAt: '2026-12-12T23:35:38.076Z', expiresAt: '2027-03-13T23:59:59.000Z' });

backofficeAnnouncements.push({ ...storefrontStudyAnnouncementDraft,
  publishedAt: '2026-12-14T09:05:17.790Z', expiresAt: '2027-03-14T23:59:59.000Z' });

backofficeAnnouncements.push({ ...storefrontPaymentRecoveryAnnouncementDraft,
  publishedAt: '2026-12-14T12:20:41.674Z', expiresAt: '2027-03-14T23:59:59.000Z' });

backofficeAnnouncements.push({ ...storefrontMinimumHintAnnouncementDraft,
  publishedAt: '2026-12-15T10:35:59.757Z', expiresAt: '2027-03-15T23:59:59.000Z' });

backofficeAnnouncements.push({ ...storefrontProductCardAnnouncementDraft,
  publishedAt: '2026-12-15T10:35:59.757Z', expiresAt: '2027-03-15T23:59:59.000Z' });

backofficeAnnouncements.push({ ...checkoutTrendingPriceAnnouncementDraft,
  publishedAt: '2026-12-15T10:56:39.719Z', expiresAt: '2027-03-15T23:59:59.000Z' });

backofficeAnnouncements.push({ ...storefrontCatalogPricesAnnouncementDraft,
  publishedAt: '2026-12-15T11:21:16.022Z', expiresAt: '2027-03-15T23:59:59.000Z' });

backofficeAnnouncements.push({
  id: 'attendance-store-closure-2026-12', revision: 1, category: 'improvement', severity: 'info',
  publishedAt: '2026-12-18T09:05:00.000Z', expiresAt: '2027-03-18T23:59:59.000Z',
  title: 'Cierre provisional de fichajes sin turno',
  message: 'Si falta la salida y no hay turno asociado, la jornada se cierra provisionalmente dos horas después del cierre de la tienda. La persona puede volver a fichar. En Personal → Fichajes e incidencias, confirma la hora real en Historial y correcciones.',
  translations: {
    en: { title: 'Provisional closure for unscheduled clock-ins', message: 'If a clock-out is missing and no shift was matched, the record closes provisionally two hours after the store closes. The employee can clock in again. In Staff → Time records and incidents, enter the actual clock-out time under History and corrections.' },
    it: { title: 'Chiusura provvisoria delle timbrature senza turno', message: 'Se manca l’uscita e non è associato un turno, la giornata viene chiusa provvisoriamente due ore dopo la chiusura del negozio. È possibile timbrare di nuovo. In Personale → Timbrature e anomalie, conferma l’ora di uscita effettiva nella cronologia delle correzioni.' },
    fr: { title: 'Clôture provisoire des pointages sans horaire attribué', message: 'En l’absence de pointage de sortie et de service associé, la journée est close provisoirement deux heures après la fermeture du magasin. La personne peut de nouveau pointer. Dans Personnel → Pointages et incidents, indiquez l’heure de sortie réelle dans l’historique des corrections.' },
    pt: { title: 'Fecho provisório dos registos sem turno', message: 'Se faltar a saída e não existir um turno associado, a jornada é encerrada provisoriamente duas horas após o fecho da loja. A pessoa pode voltar a registar a entrada. Em Pessoal → Registos e incidências, indique a hora real de saída em Histórico e correções.' },
  },
});

backofficeAnnouncements.push({
  id: 'attendance-required-shift-2026-12', revision: 1, category: 'improvement', severity: 'info',
  publishedAt: '2026-12-18T09:14:00.000Z', expiresAt: '2027-03-18T23:59:59.000Z',
  title: 'Turno obligatorio para marcar la entrada',
  message: 'En Personal, asigna un turno semanal o para una fecha dentro del horario de la tienda. Se puede marcar la entrada hasta dos horas antes. Si se adelanta más de 15 minutos, requiere revisión. La salida de una jornada iniciada sigue disponible aunque cambie el horario.',
  translations: {
    en: { title: 'Clocking in requires a shift', message: 'In Staff, assign a weekly or date-specific shift within store hours. Employees can clock in up to two hours early. Clock-ins more than 15 minutes early need review. Staff can still clock out if the schedule changes.' },
    it: { title: 'Turno obbligatorio per timbrare l’ingresso', message: 'In Personale, assegna un turno settimanale o per una data entro gli orari del negozio. Si può timbrare fino a due ore prima. Oltre 15 minuti di anticipo è necessaria una verifica. È possibile timbrare l’uscita anche se l’orario cambia.' },
    fr: { title: 'Un service est obligatoire pour pointer à l’arrivée', message: 'Dans Personnel, attribuez un service hebdomadaire ou ponctuel pendant les horaires du magasin. Le pointage est possible deux heures avant le début. Au-delà de 15 minutes d’avance, une vérification est nécessaire. Le pointage de sortie reste possible en cas de changement d’horaire.' },
    pt: { title: 'Turno obrigatório para registar a entrada', message: 'Em Pessoal, atribua um turno semanal ou para uma data dentro do horário da loja. É possível registar a entrada até duas horas antes. Uma antecedência superior a 15 minutos exige revisão. A saída continua disponível mesmo que o horário mude.' },
  },
});

backofficeAnnouncements.push({ ...storefrontPaymentSwitchAnnouncementDraft,
  publishedAt: '2026-12-18T09:49:33.539Z', expiresAt: '2027-03-18T23:59:59.000Z' });

backofficeAnnouncements.push({ ...storefrontServiceModesAnnouncementDraft,
  publishedAt: '2026-12-18T10:20:54.872Z', expiresAt: '2027-03-18T23:59:59.000Z' });

backofficeAnnouncements.push({ ...storefrontAddressSuggestionAnnouncementDraft,
  publishedAt: '2026-12-18T10:42:22.487Z', expiresAt: '2027-03-18T23:59:59.000Z' });

backofficeAnnouncements.push({ ...storefrontDrivingRoutesAnnouncementDraft,
  publishedAt: '2026-12-18T11:45:17.393Z', expiresAt: '2027-03-18T23:59:59.000Z' });

backofficeAnnouncements.push({ ...storefrontDeliveryReviewAnnouncementDraft,
  publishedAt: '2026-12-18T12:18:50.072Z', expiresAt: '2027-03-18T23:59:59.000Z' });

backofficeAnnouncements.push({ ...storefrontCartMinimumAnnouncementDraft,
  publishedAt: '2026-12-19T11:40:06.548Z', expiresAt: '2027-03-19T23:59:59.000Z' });

backofficeAnnouncements.push({ ...storefrontScheduleEditAnnouncementDraft,
  publishedAt: '2026-12-19T11:55:07.848Z', expiresAt: '2027-03-19T23:59:59.000Z' });

backofficeAnnouncements.push({ ...operationsPauseAnnouncementDraft,
  publishedAt: '2026-12-20T10:04:52.991Z', expiresAt: '2027-03-20T23:59:59.000Z' });

backofficeAnnouncements.push({ ...pauseHistoryAnnouncementDraft,
  publishedAt: '2026-12-20T21:42:52.875Z', expiresAt: '2027-03-20T23:59:59.000Z' });

backofficeAnnouncements.push({ ...storefrontChangeModeAnnouncementDraft,
  publishedAt: '2026-12-20T21:42:52.875Z', expiresAt: '2027-03-20T23:59:59.000Z' });

// RUT-03 · Publicada tras verificar el backend y el storefront.
export const storefrontVerifiedDestinationAnnouncementDraft = {
  id: 'storefront-verified-destination-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Dirección verificada antes de pagar',
  message: 'La carta conserva la ubicación verificada al elegir reparto y vuelve a comprobar la ruta y el precio al pagar. Si hace falta corregir la dirección, el cliente conserva el carrito. Se siguen usando las reglas de Entregas de tu negocio.',
  translations: {
    en: { title: 'Address verified before payment', message: 'The menu keeps the verified delivery location and checks the route and fee again at checkout. Customers can correct their address without losing their cart. Your existing delivery rules still apply.' },
    it: { title: 'Indirizzo verificato prima del pagamento', message: 'Il menu conserva la posizione verificata e ricontrolla il percorso e il costo alla cassa. Il cliente può correggere l’indirizzo senza perdere il carrello. Restano valide le tue regole di consegna.' },
    fr: { title: 'Adresse vérifiée avant le paiement', message: 'Le menu conserve le lieu de livraison vérifié et revérifie le trajet et le tarif au paiement. Le client peut corriger son adresse sans perdre son panier. Vos règles de livraison restent en vigueur.' },
    pt: { title: 'Morada verificada antes do pagamento', message: 'O menu conserva o local de entrega verificado e volta a verificar o percurso e o preço no pagamento. O cliente pode corrigir a morada sem perder o carrinho. Mantêm-se as suas regras de entrega.' },
  },
};

backofficeAnnouncements.push({ ...storefrontVerifiedDestinationAnnouncementDraft,
  publishedAt: '2026-12-22T09:14:11.733Z', expiresAt: '2027-03-22T23:59:59.000Z' });

// Activada tras verificar los tres estados en el POS publicado.
export const attendanceEntryConfirmationAnnouncementDraft = {
  id: 'attendance-entry-confirmation-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Confirmación de entrada en el POS',
  message: 'Al registrar la entrada, el POS muestra una marca verde y la hora del fichaje. La ventana se cierra sola. Una cruz roja indica un rechazo. Si ves un reloj ámbar, pulsa «Consultar resultado» antes de repetir el fichaje.',
  translations: {
    en: { title: 'Clock-in confirmation on the POS', message: 'After clock-in, the POS shows a green check and the recorded time. The window closes automatically. A red cross means the punch was rejected. If you see an amber clock, check the result before trying again.' },
    it: { title: 'Conferma di entrata sul POS', message: 'Dopo la registrazione dell’entrata, il POS mostra una spunta verde e l’ora della timbratura. La finestra si chiude da sola. Una croce rossa indica un rifiuto. Se vedi un orologio arancione, controlla il risultato prima di riprovare.' },
    fr: { title: 'Confirmation du pointage sur le POS', message: 'Une fois l’arrivée enregistrée, le POS affiche une coche verte et l’heure du pointage. La fenêtre se ferme automatiquement. Une croix rouge indique un refus. Si une horloge orange apparaît, vérifiez le résultat avant de réessayer.' },
    pt: { title: 'Confirmação de entrada no POS', message: 'Após o registo da entrada, o POS mostra um visto verde e a hora do registo. A janela fecha automaticamente. Uma cruz vermelha indica uma recusa. Se aparecer um relógio âmbar, consulte o resultado antes de tentar novamente.' },
  },
};

backofficeAnnouncements.push({ ...attendanceEntryConfirmationAnnouncementDraft,
  publishedAt: '2026-12-22T09:35:43.552Z', expiresAt: '2027-03-22T23:59:59.000Z' });

// Activada tras comprobar el POS web y asignar la versión 0.3.30 a los terminales autorizados.
export const attendanceExitConfirmationAnnouncementDraft = {
  id: 'attendance-exit-confirmation-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Confirmación de salida en el POS',
  message: 'Al registrar la salida, el POS muestra una marca verde y la hora de salida. La ventana se cierra sola. Si aparece una cruz roja, revisa el motivo. Si ves un reloj ámbar, pulsa «Consultar resultado» antes de repetir el fichaje.',
  translations: {
    en: { title: 'Clock-out confirmation on the POS', message: 'After clock-out, the POS shows a green check and the recorded time, then closes the window automatically. A red cross shows why the punch was rejected. If you see an amber clock, check the result before trying again.' },
    it: { title: 'Conferma di uscita sul POS', message: 'Dopo la timbratura, il POS mostra una spunta verde e l’ora di uscita. La finestra si chiude da sola. Se vedi una croce rossa, leggi il motivo del rifiuto. Se vedi un orologio arancione, controlla il risultato prima di riprovare.' },
    fr: { title: 'Confirmation de sortie sur le POS', message: 'Après le pointage, le POS affiche une coche verte et l’heure de sortie. La fenêtre se ferme automatiquement. Une croix rouge indique le motif du refus. Si une horloge orange apparaît, vérifiez le résultat avant de réessayer.' },
    pt: { title: 'Confirmação de saída no POS', message: 'Após o registo, o POS mostra um visto verde e a hora de saída. A janela fecha automaticamente. Se vir uma cruz vermelha, leia o motivo da recusa. Se vir um relógio âmbar, consulte o resultado antes de tentar novamente.' },
  },
};

backofficeAnnouncements.push({ ...attendanceExitConfirmationAnnouncementDraft,
  publishedAt: '2026-12-22T10:07:15.270Z', expiresAt: '2027-03-22T23:59:59.000Z' });

backofficeAnnouncements.push({
  id: 'storefront-street-delivery-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Reparto con calle y ciudad',
  message: 'El cliente puede escribir o seleccionar una calle sin indicar el portal. Si el mapa identifica la calle, se usa como referencia para calcular el reparto. Revisa el piso, la puerta y las demás indicaciones antes de salir.',
  translations: {
    en: { title: 'Delivery using street and city', message: 'Customers can type or select a street without a house number. When the map identifies the street, it is used to calculate delivery. Check the floor, door and other instructions before leaving.' },
    it: { title: 'Consegna con via e città', message: 'Il cliente può scrivere o selezionare una via senza numero civico. Se la mappa identifica la via, viene usata per calcolare la consegna. Controlla piano, interno e altre indicazioni prima di partire.' },
    fr: { title: 'Livraison avec rue et ville', message: 'Le client peut saisir ou sélectionner une rue sans numéro. Si la carte identifie la rue, elle sert de référence pour calculer la livraison. Vérifiez l’étage, la porte et les autres indications avant de partir.' },
    pt: { title: 'Entrega com rua e cidade', message: 'O cliente pode escrever ou selecionar uma rua sem indicar o número da porta. Se o mapa identificar a rua, é usada como referência para calcular a entrega. Verifique o piso, a porta e as restantes indicações antes de sair.' },
  },
  publishedAt: '2026-12-22T16:40:58.726Z', expiresAt: '2027-03-22T23:59:59.000Z',
});

backofficeAnnouncements.push({ ...storefrontOrderTrackingAnnouncementDraft,
  publishedAt: '2026-12-24T12:00:00.000Z', expiresAt: '2027-03-24T23:59:59.000Z' });

backofficeAnnouncements.push({ ...storefrontTrackingDetailsAnnouncementDraft,
  publishedAt: '2026-12-24T12:30:00.000Z', expiresAt: '2027-03-24T23:59:59.000Z' });

backofficeAnnouncements.push({ ...storefrontScheduleChangeAnnouncementDraft,
  publishedAt: '2026-12-26T09:30:00.000Z', expiresAt: '2027-03-26T23:59:59.000Z' });

export const orderReceptionAnnouncementDraft = {
  id: 'pos-order-reception-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Confirma cada pedido en el POS',
  message: 'POS 0.3.33 o superior. Si ves el contador, acepta en cinco minutos para evitar la cancelación. Para pedidos programados fuera de horario, el plazo empieza al abrir. Hasta marcarlo listo puedes rechazarlo en los tres puntos del aviso o del ticket. En Movimientos consulta la incidencia y el estado del reembolso.',
  translations: {
    en: { title: 'Confirm each order on the POS', message: 'POS 0.3.33+. If the timer appears, accept within five minutes to avoid cancellation. For orders scheduled outside business hours, the countdown starts at opening. Until marked ready, decline using the three dots on the alert or ticket. See the incident and refund status in Transactions.' },
    it: { title: 'Conferma ogni ordine sul POS', message: 'POS 0.3.33+. Se vedi il timer, accetta entro cinque minuti per evitare l’annullamento. Per gli ordini programmati fuori orario il termine parte all’apertura. Fino a quando non è pronto puoi rifiutarlo dai tre puntini dell’avviso o dello scontrino. In Movimenti trovi il motivo e lo stato del rimborso.' },
    fr: { title: 'Confirmez chaque commande sur le terminal', message: 'POS 0.3.33+. Si le compteur apparaît, acceptez sous cinq minutes pour éviter l’annulation. Pour les commandes programmées hors horaires, le délai commence à l’ouverture. Avant de la marquer prête, vous pouvez la refuser via les trois points de l’alerte ou du ticket. Consultez le motif et le remboursement dans Mouvements.' },
    pt: { title: 'Confirme cada pedido no POS', message: 'POS 0.3.33+. Se vir o contador, aceite em cinco minutos para evitar o cancelamento. Para pedidos agendados fora do horário, o prazo começa na abertura. Antes de marcar como pronto, pode rejeitar nos três pontos do aviso ou do talão. Consulte o motivo e o reembolso em Movimentos.' },
  },
};

if (process.env.POS_ORDER_RECEPTION_ENABLED === 'true') {
  backofficeAnnouncements.unshift({ ...orderReceptionAnnouncementDraft,
    publishedAt: '2026-12-26T09:41:00.000Z', expiresAt: '2027-03-26T23:59:59.000Z' });
}

export const sizeDescriptionAnnouncementDraft = {
  id: 'product-size-detail-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Un detalle para cada tamaño',
  message: 'En Productos, abre Tamaños y precios y añade un detalle como «4 unidades» o «30 cm». Los clientes lo verán al elegir y cocina lo verá en el ticket del POS actualizado. Deja el campo vacío si no lo necesitas.',
  translations: {
    en: { title: 'A detail for each size', message: 'In Products, open Sizes and prices and add a detail like “4 pieces” or “30 cm”. Customers see it when choosing a size and the kitchen sees it on updated POS tickets. Leave it blank if unnecessary.' },
    it: { title: 'Un dettaglio per ogni formato', message: 'In Prodotti, aggiungi un dettaglio come «4 pezzi» o «30 cm» accanto al prezzo di ogni formato. Lo vedranno i clienti durante la scelta e la cucina sul ticket del POS aggiornato. Il campo è facoltativo.' },
    fr: { title: 'Un détail pour chaque taille', message: 'Dans Produits, ajoutez un détail comme « 4 pièces » ou « 30 cm » à côté du prix de chaque taille. Il apparaîtra lors du choix et sur le ticket de cuisine du terminal mis à jour. Ce champ est facultatif.' },
    pt: { title: 'Um detalhe para cada tamanho', message: 'Em Produtos, adicione um detalhe como «4 unidades» ou «30 cm» ao lado do preço de cada tamanho. O cliente vê o detalhe ao escolher e a cozinha vê-o no talão do POS atualizado. O campo é opcional.' },
  },
};

if (process.env.POS_SIZE_DETAIL_ANNOUNCEMENT === 'true') {
  backofficeAnnouncements.unshift({ ...sizeDescriptionAnnouncementDraft,
    publishedAt: '2026-12-26T10:11:00.000Z', expiresAt: '2027-03-26T23:59:59.000Z' });
}

backofficeAnnouncements.unshift({
  id: 'product-size-price-help-2026-12', revision: 1, category: 'improvement', severity: 'info',
  publishedAt: '2026-12-26T10:28:00.000Z', expiresAt: '2027-03-26T23:59:59.000Z',
  title: 'Identifica los tamaños sin precio',
  message: 'En Tamaños y precios, la línea de ayuda indica qué tamaños necesitan un precio. Introduce un importe mayor que cero o desmarca el tamaño que no quieras ofrecer.',
  translations: {
    en: { title: 'Spot sizes missing a price', message: 'Under Sizes and prices, the help text lists the sizes that need a price. Enter an amount greater than zero or uncheck any size you do not want to offer.' },
    it: { title: 'Individua i formati senza prezzo', message: 'Nella sezione dei formati e dei prezzi, il testo di aiuto indica a quali formati manca il prezzo. Inserisci un importo maggiore di zero o deseleziona il formato che non vuoi offrire.' },
    fr: { title: 'Repérez les tailles sans prix', message: 'Dans la section des tailles et des prix, le texte d’aide indique les tailles à compléter. Saisissez un prix supérieur à zéro ou décochez la taille que vous ne souhaitez pas proposer.' },
    pt: { title: 'Identifique os tamanhos sem preço', message: 'Na secção de tamanhos e preços, o texto de ajuda indica os tamanhos sem preço. Introduza um valor superior a zero ou desmarque o tamanho que não pretende oferecer.' },
  },
});

backofficeAnnouncements.unshift({
  id: 'incentive-reward-variant-2026-12', revision: 1, category: 'improvement', severity: 'info',
  publishedAt: '2026-12-29T09:40:16.000Z', expiresAt: '2027-03-29T23:59:59.000Z',
  title: 'Elige el tamaño del premio',
  message: 'En Incentivos, elige el producto y la presentación que quieres regalar. Si hay una sola, se selecciona automáticamente. Los clientes verán el detalle del tamaño en la carta y el carrito. Si aparece un aviso, edita el incentivo y confirma una presentación disponible.',
  translations: {
    en: { title: 'Choose the reward size', message: 'In Incentives, choose the product and size to give away. A single size is selected automatically. Customers see the size details on the menu and in the cart. If a warning appears, edit the incentive and confirm an available size.' },
    it: { title: 'Scegli il formato del premio', message: 'In Incentivi, scegli il prodotto e il formato da regalare. Se è disponibile un solo formato, viene selezionato automaticamente. I clienti vedono i dettagli nel menu e nel carrello. Se compare un avviso, modifica l’incentivo e conferma un formato disponibile.' },
    fr: { title: 'Choisissez la taille du cadeau', message: 'Dans Incitations, choisissez le produit et la taille à offrir. Une taille unique est sélectionnée automatiquement. Les clients voient les détails dans le menu et le panier. Si une alerte apparaît, modifiez l’offre et confirmez une taille disponible.' },
    pt: { title: 'Escolha o tamanho da oferta', message: 'Em Incentivos, escolha o produto e o tamanho a oferecer. Se houver apenas um tamanho, este é selecionado automaticamente. Os clientes veem os detalhes na ementa e no carrinho. Se surgir um aviso, edite o incentivo e confirme um tamanho disponível.' },
  },
});

backofficeAnnouncements.unshift({
  publishedAt: '2026-12-29T10:03:13.000Z', expiresAt: '2027-03-29T23:59:59.000Z',
  id: 'empty-sms-alert-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'Un aviso especial cuando se agotan los SMS',
  message: 'Cuando queden 0 SMS verás un surtidor vacío. Pulsa «Recargar ahora» para abrir el formulario. Si cierras el aviso, el saldo seguirá visible en rojo en Avisos hasta que recargues.',
  translations: {
    en: { title: 'A new alert when you run out of SMS credits', message: 'An empty fuel gauge appears when you have 0 SMS credits. Select “Top up now” to open the form. If you close the alert, Notifications will stay red until you top up.' },
    it: { title: 'Un avviso speciale quando finiscono gli SMS', message: 'Quando restano 0 SMS vedrai un distributore a secco. Premi «Ricarica ora» per aprire il modulo. Se chiudi l’avviso, la voce Notifiche resterà rossa fino alla ricarica.' },
    fr: { title: 'Une alerte spéciale quand le solde de SMS est épuisé', message: 'Une jauge vide apparaît quand il reste 0 SMS. Sélectionnez « Recharger maintenant » pour ouvrir le formulaire. Si vous fermez l’alerte, la rubrique Notifications restera rouge jusqu’à la recharge.' },
    pt: { title: 'Um aviso especial quando os SMS acabam', message: 'Quando restarem 0 SMS, verá um indicador de combustível vazio. Prima «Carregar agora» para abrir o formulário. Se fechar o aviso, a secção de notificações ficará vermelha até à recarga.' },
  },
});

backofficeAnnouncements.unshift({
  publishedAt: '2026-12-29T10:03:13.000Z', expiresAt: '2027-03-29T23:59:59.000Z',
  id: 'incentive-countdown-2026-12', revision: 1, category: 'improvement', severity: 'info',
  title: 'El regalo y la cuenta atrás, junto al carrito',
  message: 'En móvil, la carta muestra el regalo junto al carrito y cuánto falta para ganarlo. Si el incentivo tiene hora de fin, el reloj se pone rojo en los últimos cinco minutos. En Incentivos puedes ajustar el importe, la presentación y el horario.',
  translations: {
    en: { title: 'A gift countdown next to the cart', message: 'On mobile, customers see the gift and how much more to spend next to the cart. For timed rewards, the clock turns red in the last five minutes. Set the amount, size and schedule in Incentives.' },
    it: { title: 'Il regalo e il conto alla rovescia accanto al carrello', message: 'Su mobile, accanto al carrello compaiono il regalo e la cifra che manca per ottenerlo. Se è previsto un orario di fine, il timer diventa rosso negli ultimi cinque minuti. In Incentivi puoi impostare importo, formato e orario.' },
    fr: { title: 'Le cadeau et le compte à rebours près du panier', message: 'Sur mobile, le cadeau et le montant restant à dépenser apparaissent près du panier. Si une heure de fin est prévue, le minuteur passe au rouge pendant les cinq dernières minutes. Dans Incitations, réglez le montant, la taille et les horaires.' },
    pt: { title: 'A oferta e a contagem decrescente junto ao carrinho', message: 'No telemóvel, os clientes veem a oferta e quanto falta gastar junto ao carrinho. Se houver hora de fim, o relógio fica vermelho nos últimos cinco minutos. Em Incentivos, ajuste o valor, o tamanho e o horário.' },
  },
});

backofficeAnnouncements.unshift({
  id: 'catalog-mobile-search-gift-2026-12', revision: 1, category: 'improvement', severity: 'info',
  publishedAt: '2026-12-29T10:18:12.000Z', expiresAt: '2027-03-29T23:59:59.000Z',
  title: 'El regalo en primer lugar y la búsqueda a pantalla completa',
  message: 'En la carta, el botón explica cómo funcionan los regalos hasta que programes uno. Después muestra el día y la hora, la cuenta atrás y el siguiente regalo. La lupa abre la búsqueda a pantalla completa. Pulsa «Cerrar» para volver a tu sitio.',
  translations: {
    en: { title: 'Gifts come first, with full-screen search', message: 'The menu explains how gifts work until you schedule one. Then it shows the date and time, the countdown and the next gift. Tap search for full-screen results and Close to return to the same spot.' },
    it: { title: 'Il regalo in primo piano e la ricerca a schermo intero', message: 'Il menu spiega come funzionano i regali finché non ne programmi uno. Poi mostra giorno e ora, il conto alla rovescia e il regalo successivo. La lente apre la ricerca a schermo intero. Premi Chiudi per tornare allo stesso punto.' },
    fr: { title: 'Le cadeau en tête et la recherche en plein écran', message: 'La carte explique comment obtenir un cadeau, puis affiche la date et l’heure du cadeau programmé, le compte à rebours et le cadeau suivant. La loupe ouvre la recherche en plein écran. Touchez Fermer pour retrouver votre place.' },
    pt: { title: 'A oferta em primeiro lugar e a pesquisa em ecrã inteiro', message: 'A ementa explica como funcionam as ofertas até programar uma. Depois mostra o dia e a hora, a contagem decrescente e a oferta seguinte. A lupa abre a pesquisa em ecrã inteiro. Toque em Fechar para voltar ao mesmo ponto.' },
  },
});

backofficeAnnouncements.unshift({ ...commercialPreviewAnnouncementDraft,
  publishedAt: '2026-12-29T12:37:01.000Z', expiresAt: '2027-03-29T23:59:59.000Z' });
backofficeAnnouncements.unshift({ ...customerContactsAnnouncementDraft,
  publishedAt: '2026-12-31T11:51:39.000Z', expiresAt: '2027-03-31T23:59:59.000Z' });

// Added by the notification service only when this partner has no incentives.
export const firstGiftNotice = {
  id: 'first-gift', revision: 1, category: 'notice', severity: 'info',
  publishedAt: '2026-12-29T10:43:00.000Z',
  title: '¡Dale chispa a tu motor!',
  message: 'Tu carta ya tiene sitio para un regalo. Elige el producto, el importe mínimo y el horario. Cuando lo actives, tus clientes verán cómo conseguirlo.',
  action: { target: 'first-gift', label: 'Configurar mi primer regalo' },
  translations: {
    en: { title: 'Give your engine a spark!', message: 'Your menu already has a spot for a gift. Choose the item, minimum spend and times. Once you activate it, customers will see how to earn it.', actionLabel: 'Set up my first gift' },
    it: { title: 'Dai una scintilla al tuo motore!', message: 'Il tuo menu ha già uno spazio per un regalo. Scegli il prodotto, la spesa minima e gli orari. Quando lo attivi, i clienti vedranno come ottenerlo.', actionLabel: 'Configura il mio primo regalo' },
    fr: { title: 'Donnez du peps à votre moteur !', message: 'Votre carte a déjà une place pour un cadeau. Choisissez le produit, le montant minimum et les horaires. Dès son activation, vos clients verront comment l’obtenir.', actionLabel: 'Configurer mon premier cadeau' },
    pt: { title: 'Dê uma faísca ao seu motor!', message: 'A sua ementa já tem espaço para uma oferta. Escolha o produto, o valor mínimo e o horário. Quando a ativar, os clientes verão como a receber.', actionLabel: 'Configurar a minha primeira oferta' },
  },
};

export const firstCouponNotice = {
  id: 'first-coupon', revision: 1, category: 'notice', severity: 'info',
  publishedAt: '2026-12-29T10:43:00.000Z',
  title: '¡Pon tus cupones en marcha!',
  message: 'Dales a tus clientes un motivo para volver. Elige el descuento y decide si quieres compartirlo en la galería o reservarlo para un grupo.',
  action: { target: 'first-coupon', label: 'Crear mi primer cupón' },
  translations: {
    en: { title: 'Get your coupons rolling!', message: 'Give customers a reason to come back. Choose a discount and share it in the gallery or reserve it for a group.', actionLabel: 'Create my first coupon' },
    it: { title: 'Metti in moto i tuoi buoni!', message: 'Dai ai clienti un motivo per tornare. Scegli lo sconto e decidi se mostrarlo in galleria o riservarlo a un gruppo.', actionLabel: 'Crea il mio primo buono' },
    fr: { title: 'Lancez vos premiers coupons !', message: 'Donnez envie à vos clients de revenir. Choisissez une remise et publiez-la dans la galerie ou réservez-la à un groupe.', actionLabel: 'Créer mon premier coupon' },
    pt: { title: 'Ponha os seus cupões em marcha!', message: 'Dê aos clientes um motivo para voltar. Escolha o desconto e decida se quer partilhá-lo na galeria ou reservá-lo para um grupo.', actionLabel: 'Criar o meu primeiro cupão' },
  },
};

export const firstQrNotice = {
  id: 'first-qr', revision: 1, category: 'notice', severity: 'info',
  publishedAt: '2026-12-29T10:43:00.000Z',
  title: '¡Pon tu QR a rodar!',
  message: 'Convierte cada entrega en una invitación a volver. Crea un token QR con una oferta, imprímelo y ponlo en la bolsa para que tus clientes lleguen directamente a tu tienda.',
  action: { target: 'first-qr', label: 'Crear mi primer token QR' },
  translations: {
    en: { title: 'Get your QR code rolling!', message: 'Turn every delivery into an invitation to return. Create a QR token with an offer, print it and add it to the bag so customers can go straight to your store.', actionLabel: 'Create my first QR token' },
    it: { title: 'Metti in moto il tuo QR!', message: 'Trasforma ogni consegna in un invito a tornare. Crea un token QR con un’offerta, stampalo e mettilo nella busta per portare i clienti al tuo negozio.', actionLabel: 'Crea il mio primo token QR' },
    fr: { title: 'Faites rouler votre QR code !', message: 'Transformez chaque livraison en invitation à revenir. Créez un jeton QR avec une offre, imprimez-le et glissez-le dans le sac pour guider vos clients vers votre boutique.', actionLabel: 'Créer mon premier jeton QR' },
    pt: { title: 'Ponha o seu QR a circular!', message: 'Transforme cada entrega num convite para voltar. Crie um token QR com uma oferta, imprima-o e coloque-o no saco para levar os clientes à sua loja.', actionLabel: 'Criar o meu primeiro token QR' },
  },
};

export const publicGalleryNotice = {
  id: 'public-gallery', revision: 1, category: 'notice', severity: 'info',
  publishedAt: '2026-12-29T10:43:00.000Z',
  title: '¡Enciende tu escaparate!',
  message: 'Dale visibilidad a una oferta en la galería de cupones. Selecciona «Público», elige el descuento y las zonas donde quieres mostrarlo. Tus cupones privados seguirán siendo privados.',
  action: { target: 'public-gallery', label: 'Preparar un cupón público' },
  translations: {
    en: { title: 'Light up your storefront!', message: 'Show an offer in the coupon gallery. Choose Public, set a discount and select the areas where it should appear. Your private coupons will stay private.', actionLabel: 'Set up a public coupon' },
    it: { title: 'Accendi la tua vetrina!', message: 'Mostra un’offerta nella galleria dei buoni. Scegli Pubblico, imposta lo sconto e seleziona le zone. I tuoi buoni privati resteranno privati.', actionLabel: 'Prepara un buono pubblico' },
    fr: { title: 'Illuminez votre vitrine !', message: 'Affichez une offre dans la galerie de coupons. Choisissez Public, la remise et les zones concernées. Vos coupons privés resteront privés.', actionLabel: 'Préparer un coupon public' },
    pt: { title: 'Ilumine a sua montra!', message: 'Mostre uma oferta na galeria de cupões. Selecione Público, o desconto e as zonas onde quer apresentar a oferta. Os seus cupões privados continuarão privados.', actionLabel: 'Preparar um cupão público' },
  },
};

export const firstPromoNotice = {
  id: 'first-promo', revision: 1, category: 'notice', severity: 'info',
  publishedAt: '2026-12-29T10:43:00.000Z',
  title: '¡Arranca con una promo!',
  message: '¿Qué productos van mejor juntos? Reúne tus favoritos en una promo, ponle precio y elige cuándo ofrecerla en tu carta.',
  action: { target: 'first-promo', label: 'Crear mi primera promo' },
  translations: {
    en: { title: 'Kick off your first promotion!', message: 'Which products go well together? Combine your favourites in a promotion, set a price and choose when to offer it on your menu.', actionLabel: 'Create my first promotion' },
    it: { title: 'Parti con una promo!', message: 'Quali prodotti stanno bene insieme? Riunisci i tuoi preferiti in una promo, scegli il prezzo e quando proporla nel menu.', actionLabel: 'Crea la mia prima promo' },
    fr: { title: 'Démarrez avec une promo !', message: 'Quels produits vont bien ensemble ? Réunissez vos favoris dans une promo, fixez le prix et choisissez quand la proposer sur la carte.', actionLabel: 'Créer ma première promo' },
    pt: { title: 'Arranque com uma promoção!', message: 'Que produtos combinam melhor? Junte os seus favoritos numa promoção, defina o preço e escolha quando a apresentar na ementa.', actionLabel: 'Criar a minha primeira promoção' },
  },
};

export const firstDealNotice = {
  id: 'first-deal', revision: 1, category: 'notice', severity: 'info',
  publishedAt: '2026-12-29T10:43:00.000Z',
  title: '¡Dale turbo a tu producto estrella!',
  message: 'Con un Top Deal, tus clientes ven el descuento directamente en la carta, sin introducir códigos. Elige el producto, la rebaja y el horario.',
  action: { target: 'first-deal', label: 'Crear mi primer Top Deal' },
  translations: {
    en: { title: 'Turbocharge your star product!', message: 'With a Top Deal, customers see the discount on the menu without entering a code. Choose the product, discount and times.', actionLabel: 'Create my first Top Deal' },
    it: { title: 'Metti il turbo al tuo prodotto di punta!', message: 'Con un Top Deal i clienti vedono lo sconto nel menu senza inserire codici. Scegli il prodotto, lo sconto e gli orari.', actionLabel: 'Crea il mio primo Top Deal' },
    fr: { title: 'Donnez un coup de turbo à votre produit phare !', message: 'Avec un Top Deal, la remise apparaît sur la carte sans avoir à saisir de code. Choisissez le produit, la remise et les horaires.', actionLabel: 'Créer mon premier Top Deal' },
    pt: { title: 'Dê turbo ao seu produto estrela!', message: 'Com um Top Deal, os clientes veem o desconto na ementa sem introduzir códigos. Escolha o produto, o desconto e o horário.', actionLabel: 'Criar o meu primeiro Top Deal' },
  },
};

backofficeAnnouncements.unshift({
  id: 'offers-performance-2026-12', revision: 1, category: 'improvement', severity: 'info',
  publishedAt: '2026-12-29T11:03:34.000Z', expiresAt: '2027-03-29T23:59:59.000Z',
  title: '¿Cómo van tus ofertas?',
  message: 'En Ofertas, entra en una sección y pulsa «Ver seguimiento» para comparar hoy, esta semana y los últimos 30 días. En Cupones también puedes editar códigos públicos sin entregar y abrir Coupon Gallery para consultar visitas y retiradas. Las visitas se miden desde ahora en sesiones con permiso de analítica.',
  translations: {
    en: { title: 'How are your offers doing?', message: 'Open a section in Offers and choose “Ver seguimiento” to compare today, this week and the last 30 days. In Coupons, edit unclaimed public coupons and open Coupon Gallery to check visits and claims. Visit counts start now and include sessions with analytics consent.' },
    it: { title: 'Come vanno le tue offerte?', message: 'Apri una sezione di Offerte e premi «Ver seguimiento» per confrontare oggi, la settimana e gli ultimi 30 giorni. In Buoni puoi modificare i codici pubblici non assegnati e consultare visite e ritiri in Coupon Gallery. Da ora le visite contano le sessioni con consenso alle analisi.' },
    fr: { title: 'Comment se portent vos offres ?', message: 'Dans Offres, ouvrez une rubrique et choisissez « Ver seguimiento » pour comparer la journée, la semaine et les 30 derniers jours. Dans Coupons, modifiez les codes publics non attribués et consultez les visites et retraits dans Coupon Gallery. Les visites sont comptées dès maintenant avec consentement à la mesure d’audience.' },
    pt: { title: 'Como estão a funcionar as suas ofertas?', message: 'Abra uma secção de Ofertas e selecione «Ver seguimiento» para comparar o dia, a semana e os últimos 30 dias. Em Cupões pode editar códigos públicos não atribuídos e consultar visitas e levantamentos na Coupon Gallery. A partir de agora, as visitas contam sessões com autorização para análise.' },
  },
});

backofficeAnnouncements.unshift({
  id: 'incentive-validity-2026-12', revision: 1, category: 'improvement', severity: 'info',
  publishedAt: '2026-12-29T11:21:23.389Z', expiresAt: '2027-03-29T23:59:59.000Z',
  title: 'Revisa cuándo vence cada regalo',
  message: 'En Ofertas → Incentivos verás las fechas de inicio y fin junto al horario diario. Los regalos caducados salen de la agenda. Para volver a ofrecer uno, pulsa Renovar en la lista o en su aviso, elige las fechas y confirma. En la carta, toca el regalo para ver el producto, el mínimo y la cuenta atrás.',
  translations: {
    en: { title: 'Check when each gift expires', message: 'Under Offers → Incentives, the start and end dates appear alongside the daily hours. Expired gifts leave the schedule. To offer it again, select Renew in the list or its notice, choose the dates and confirm. In the menu, tap the gift to see the item, minimum spend and countdown.' },
    it: { title: 'Controlla quando scade ogni regalo', message: 'In Offerte → Incentivi trovi le date di inizio e fine accanto agli orari giornalieri. I regali scaduti escono dal calendario. Per riproporli, premi Rinnova nella lista o nell’avviso, scegli le date e conferma. Nel menu tocca il regalo per vedere il prodotto, la spesa minima e il conto alla rovescia.' },
    fr: { title: 'Vérifiez la date de fin de chaque cadeau', message: 'Dans Offres → Incitations, les dates de début et de fin figurent à côté des horaires. Les cadeaux expirés quittent le calendrier. Pour les proposer à nouveau, cliquez sur Renouveler dans la liste ou la notification, choisissez les dates et confirmez. Sur la carte, touchez le cadeau pour voir le produit, le minimum et le compte à rebours.' },
    pt: { title: 'Veja quando termina cada oferta', message: 'Em Ofertas → Incentivos, consulte as datas de início e fim junto ao horário diário. As ofertas expiradas saem da agenda. Para voltar a propor uma oferta, selecione Renovar na lista ou no aviso, escolha as datas e confirme. Na ementa, toque no presente para ver o produto, o valor mínimo e a contagem decrescente.' },
  },
});

export function expiredGiftNotice(gift) {
  const format = (lang, title, actionLabel, message) => {
    const date = new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeZone: process.env.TIMEZONE || 'Europe/Madrid' }).format(gift.endsAt);
    return { title, actionLabel, message: message.replace('{date}', date).replace('{name}', () => gift.name) };
  };
  const es = format('es', '¡A este regalo se le acabó el tiempo!', 'Renovar regalo', '«{name}» caducó el {date} y ya no aparece en la carta. Elige nuevas fechas para volver a ofrecerlo con el mismo premio y horario.');
  return {
    id: 'renew-gift', revision: gift.id + '-' + Number(gift.endsAt), category: 'notice', severity: 'warning',
    requiresAction: false, publishedAt: gift.endsAt.toISOString(), title: es.title, message: es.message,
    action: { target: 'renew-gift', label: es.actionLabel, incentiveId: gift.id },
    translations: {
      en: format('en', 'Time ran out for this gift!', 'Renew gift', '“{name}” expired on {date} and left the menu. Choose new dates to bring it back with the same reward and hours.'),
      it: format('it', 'Tempo scaduto per questo regalo!', 'Rinnova regalo', '«{name}» è scaduto il {date} e non compare più nel menu. Scegli nuove date mantenendo il premio e gli orari.'),
      fr: format('fr', 'Ce cadeau a fait son temps !', 'Renouveler le cadeau', '« {name} » a expiré le {date} et a quitté la carte. Choisissez de nouvelles dates en gardant le cadeau et les horaires.'),
      pt: format('pt', 'O tempo deste presente acabou!', 'Renovar presente', '«{name}» expirou a {date} e saiu da ementa. Escolha novas datas para voltar a oferecer o mesmo presente no mesmo horário.'),
    },
  };
}

const renewalNames = {
  coupons: ["Cupones", "Coupons", "Buoni", "Coupons", "Cupões"],
  qr: ["Tokens QR", "QR tokens", "Token QR", "Jetons QR", "Tokens QR"],
  promos: ["Promos", "Promotions", "Promozioni", "Promotions", "Promoções"],
  deals: ["Top Deals", "Top Deals", "Top Deals", "Top Deals", "Top Deals"],
};

export function expiredOfferNotice({ section, latest, count }) {
  const [es, en, it, fr, pt] = renewalNames[section];
  const target = "renew-" + section;
  const action = count === 1;
  return {
    id: target, revision: +latest, severity: "warning", category: "notice",
    requiresAction: false, publishedAt: latest.toISOString(),
    title: es + " · ¡Se acabó el tiempo!",
    message: {
      coupons: (action ? "Ha caducado un cupón público sin entregar." : "Han caducado " + count + " cupones públicos sin entregar.") +
        " Al renovar, cada cupón conserva su código y su descuento.",
      qr: (action ? "Tu token QR ha caducado." : "Han caducado " + count + " tokens QR.") +
        " Renueva las fechas y sigue usando el mismo QR sin volver a imprimirlo.",
      promos: (action ? "Tu promo ha caducado." : "Han caducado " + count + " promos.") +
        " Elige nuevas fechas para volver a ofrecer los mismos productos al mismo precio.",
      deals: (action ? "Tu Top Deal ha caducado." : "Han caducado " + count + " Top Deals.") +
        " Recupera el descuento con nuevas fechas. Se mantienen los límites y el historial de ventas.",
    }[section],
    action: { target, label: action ? { coupons:"Renovar cupón", qr:"Renovar token QR", promos:"Renovar promo", deals:"Renovar Top Deal" }[section] : "Elegir oferta" },
    translations: {
      en: { title: en + " · Time’s up!", message: action ? "An offer expired. Choose new dates and keep its history." :
        count + " offers expired. Choose one to renew. Each keeps its history.", actionLabel: action ? "Renew" : "View expired offers" },
      it: { title: it + " · Tempo scaduto!", message: action ? "Un’offerta è scaduta. Scegli nuove date e conserva lo storico." :
        count + " offerte scadute. Scegli quale rinnovare mantenendo lo storico.", actionLabel: action ? "Rinnova" : "Vedi offerte scadute" },
      fr: { title: fr + " · Le temps est écoulé !", message: action ? "Une offre a expiré. Choisissez de nouvelles dates en gardant son historique." :
        count + " offres ont expiré. Choisissez celle à renouveler en gardant son historique.", actionLabel: action ? "Renouveler" : "Voir les offres expirées" },
      pt: { title: pt + " · Acabou o tempo!", message: action ? "Uma oferta expirou. Escolha novas datas e mantenha o histórico." :
        count + " ofertas expiraram. Escolha qual renovar, mantendo o histórico.", actionLabel: action ? "Renovar" : "Ver ofertas expiradas" },
    },
  };
}

backofficeAnnouncements.unshift({
  id: 'renew-expired-offers-2026-12', revision: 1, category: 'improvement', severity: 'info',
  publishedAt: '2026-12-29T11:48:00.000Z', expiresAt: '2027-03-29T23:59:59.000Z',
  title: 'Más tiempo para tus ofertas',
  message: 'En Ofertas, pulsa Renovar para cambiar las fechas de un cupón público sin entregar, un token QR, una promo o un Top Deal caducado. También puedes hacerlo desde Avisos. Si caducan varios a la vez, elige cuál renovar y confirma las fechas.',
  translations: {
    en: { title: 'More time for your offers', message: 'In Offers, select Renew to change the dates of an expired unclaimed public coupon, QR token, promotion or Top Deal. You can also start from Notices. If several have expired, select one and confirm the dates.' },
    it: { title: 'Più tempo per le tue offerte', message: 'In Offerte, premi Rinnova per cambiare le date di un buono pubblico non assegnato, un token QR, una promozione o un Top Deal scaduto. Puoi anche partire dagli avvisi. Se ne sono scaduti diversi, scegline uno e conferma le date.' },
    fr: { title: 'Prolongez vos offres', message: 'Dans Offres, cliquez sur Renouveler pour modifier les dates d’un coupon public non attribué, d’un jeton QR, d’une promotion ou d’un Top Deal expiré. Vous pouvez aussi partir des notifications. Sélectionnez une offre et confirmez les dates.' },
    pt: { title: 'Mais tempo para as suas ofertas', message: 'Em Ofertas, selecione Renovar para alterar as datas de um cupão público não atribuído, token QR, promoção ou Top Deal que tenha expirado. Também pode começar em Avisos. Escolha uma oferta e confirme as datas.' },
  },
});

backofficeAnnouncements.unshift({
  id: 'storefront-promo-detail-2026-12', revision: 1, category: 'improvement', severity: 'info',
  publishedAt: '2026-12-29T11:55:15.000Z', expiresAt: '2027-03-29T23:59:59.000Z',
  title: 'Tus promos se abren con un toque',
  message: 'En la tienda, al tocar una promo se abre el detalle sin girar la tarjeta. Tus clientes pueden ver qué incluye, elegir los productos y pulsar Añadir. En las promos sin opciones, el icono del carrito permite añadirlas directamente.',
  translations: {
    en: { title: 'Open promotions with one tap', message: 'Tapping a promotion in your store opens its details without flipping the card. Customers can see what’s included, choose products and tap Add. For promotions without choices, the cart icon still adds them directly.' },
    it: { title: 'Le tue promo si aprono con un tocco', message: 'Nel negozio basta toccare una promo per vedere i dettagli senza girare la scheda. I clienti possono consultare il contenuto, scegliere i prodotti e premere Aggiungi. Per le promo senza opzioni, basta toccare l’icona del carrello per aggiungerle direttamente.' },
    fr: { title: 'Vos promos s’ouvrent en un geste', message: 'En boutique, il suffit de toucher une promo pour voir les détails sans retourner la carte. Vos clients peuvent consulter le contenu, choisir les produits et appuyer sur Ajouter. Pour les promos sans options, l’icône du panier permet un ajout direct.' },
    pt: { title: 'As suas promoções abrem com um toque', message: 'Na loja, basta tocar numa promoção para ver os detalhes sem virar o cartão. Os clientes podem ver o que está incluído, escolher os produtos e tocar em Adicionar. Nas promoções sem opções, o ícone do carrinho permite adicioná-las diretamente.' },
  },
});

backofficeAnnouncements.unshift({
  id: 'store-promo-availability-2026-12', revision: 1, category: 'improvement', severity: 'info',
  publishedAt: '2026-12-29T12:16:25.000Z', expiresAt: '2027-03-29T23:59:59.000Z',
  title: '¿Por qué no se ve mi promo?',
  message: 'En Ofertas, abre Promos y pulsa Crear o editar promos. Si falta un producto, verás qué tienda y qué tamaño están afectados. Pulsa Revisar promo para ajustar la selección. Antes de guardar, comprueba los avisos de cada tienda.',
  translations: {
    en: { title: 'Why is my promotion hidden?', message: 'In Offers, open Promotions and select Create or edit promotions. Missing products are shown by store and size. Select Review promotion to adjust the selection and check the warnings for each store before saving.' },
    it: { title: 'Perché la mia promo non si vede?', message: 'In Offerte, apri Promo e scegli Crea o modifica promo. Per ogni prodotto mancante vedrai il negozio e il formato interessati. Seleziona Controlla promo per modificare la selezione e verifica gli avvisi di ogni negozio prima di salvare.' },
    fr: { title: 'Pourquoi ma promo est-elle masquée ?', message: 'Dans Offres, ouvrez Promos puis Créer ou modifier des promos. Chaque produit manquant est indiqué avec la boutique et la taille concernées. Choisissez Vérifier la promo pour ajuster la sélection et consultez les alertes avant d’enregistrer.' },
    pt: { title: 'Porque é que a minha promoção não aparece?', message: 'Em Ofertas, abra Promoções e selecione Criar ou editar promoções. Para cada produto em falta, verá a loja e o tamanho afetados. Selecione Verificar promoção para ajustar a seleção e consulte os avisos antes de guardar.' },
  },
});
