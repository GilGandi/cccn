// Linha do tempo da história da igreja.
// Para trocar uma foto: coloque o arquivo em /public/historia/ e preencha `foto: '/historia/nome.jpg'`
// (ou use uma URL https). Enquanto `foto` for null, aparece um espaço reservado elegante.
// `texto: null` usa os parágrafos já cadastrados no admin (historia_p1..p3), na ordem.
// Os textos de exemplo abaixo devem ser substituídos pelo texto real de cada fase.
export type Capitulo = {
  ano: string
  titulo: string
  texto: string | null
  foto: string | null
  legenda: string
}

export const capitulos: Capitulo[] = [
  { ano: '2013', titulo: 'O começo', texto: null, foto: null, legenda: 'Os primeiros irmãos reunidos' },
  { ano: '2013', titulo: 'Onde estamos', texto: null, foto: null, legenda: 'O bairro Aparecida, em Campos Novos' },
  { ano: '2014', titulo: 'Fé, acolhimento e transformação', texto: null, foto: null, legenda: 'Um lugar de vidas transformadas' },
  { ano: '2015', titulo: 'Crescendo em família', texto: 'Escreva aqui o que aconteceu neste período da história da igreja.', foto: null, legenda: 'Legenda da foto' },
  { ano: '2016', titulo: 'Novos passos', texto: 'Escreva aqui o que aconteceu neste período da história da igreja.', foto: null, legenda: 'Legenda da foto' },
  { ano: '2017', titulo: 'Capítulo', texto: 'Escreva aqui o que aconteceu neste período da história da igreja.', foto: null, legenda: 'Legenda da foto' },
  { ano: '2018', titulo: 'Capítulo', texto: 'Escreva aqui o que aconteceu neste período da história da igreja.', foto: null, legenda: 'Legenda da foto' },
  { ano: '2019', titulo: 'Capítulo', texto: 'Escreva aqui o que aconteceu neste período da história da igreja.', foto: null, legenda: 'Legenda da foto' },
  { ano: '2020', titulo: 'Capítulo', texto: 'Escreva aqui o que aconteceu neste período da história da igreja.', foto: null, legenda: 'Legenda da foto' },
  { ano: '2021', titulo: 'Capítulo', texto: 'Escreva aqui o que aconteceu neste período da história da igreja.', foto: null, legenda: 'Legenda da foto' },
  { ano: '2022', titulo: 'Capítulo', texto: 'Escreva aqui o que aconteceu neste período da história da igreja.', foto: null, legenda: 'Legenda da foto' },
  { ano: '2023', titulo: 'Capítulo', texto: 'Escreva aqui o que aconteceu neste período da história da igreja.', foto: null, legenda: 'Legenda da foto' },
  { ano: '2024', titulo: 'Capítulo', texto: 'Escreva aqui o que aconteceu neste período da história da igreja.', foto: null, legenda: 'Legenda da foto' },
  { ano: 'Hoje', titulo: 'Seguimos juntos', texto: 'Escreva aqui como a comunidade vive hoje.', foto: null, legenda: 'Legenda da foto' },
]
