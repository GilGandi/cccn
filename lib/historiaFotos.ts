// Fotos da história da igreja (aparecem no fim da página, em grade).
// Para adicionar: coloque o arquivo em /public/historia/ e inclua uma linha abaixo,
// ex.: { src: '/historia/2013-primeiro-culto.jpg', legenda: 'Primeiro culto', ano: '2013' }
// Enquanto a lista estiver vazia, mostra 12 espaços reservados.
export type FotoHistoria = { src: string; legenda?: string; ano?: string }

export const fotosHistoria: FotoHistoria[] = []
