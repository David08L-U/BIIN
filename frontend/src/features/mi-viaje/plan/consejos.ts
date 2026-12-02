export const incluyeCenote = (actividades: { tipo: string; titulo: string; esCenote?: boolean }[]) =>
  actividades.some(actividad => actividad.esCenote || (actividad.tipo === 'lugar' && /\bcenotes?\b/i.test(actividad.titulo)))

export function consejosViaje(cenote: boolean) {
  const consejos = [
    { icono: 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19m0-14-1.5 1.5m-11 11L5 19m11-7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z', titulo: 'Prepárate para el sol', texto: 'Lleva sombrero y agua.' },
    { icono: 'M3 5h18v12H3zM3 20h18m-6-9a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z', titulo: 'Efectivo en mano', texto: 'Lleva billetes pequeños y confirma qué medios de pago acepta cada lugar.' },
  ]
  if (cenote) consejos.push({
    icono: 'M12 2C8 8 5 11 5 15a7 7 0 0 0 14 0c0-4-3-7-7-13ZM8 16a4 4 0 0 0 4 3', titulo: 'Cuida el cenote',
    texto: 'Entra al agua sin bloqueador, perfumes ni maquillaje. Enjuágate antes y sigue las indicaciones del lugar.',
  })
  return consejos
}
