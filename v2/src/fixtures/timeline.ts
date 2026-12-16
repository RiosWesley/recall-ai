import type { TimelineEvent } from './types.ts'

export const timeline: TimelineEvent[] = [
  { id: 'ev-corrida', date: '2024-01-11', title: 'Primeiro treino na Corrida Ibirapuera', summary: 'Você e o Thiago entraram no grupo da Patrícia no mesmo dia.', personIds: ['p-thiago', 'p-patricia'], messageIds: ['cor-03', 'cor-04', 'cor-05'] },
  { id: 'ev-namoro', date: '2024-03-08', title: 'Primeiro jantar com o Thiago', summary: 'Tan Tan, sexta às 20h. Ele avisou da alergia a camarão.', personIds: ['p-thiago'], messageIds: ['thi-06', 'thi-08'] },
  { id: 'ev-pagali', date: '2024-07-01', title: 'Primeiro dia na Pagali', summary: 'Indicada pelo Diego, contratada pela Renata para o time de produto.', personIds: ['p-diego', 'p-renata'], messageIds: ['tur-05', 'tur-08', 'pag-01'] },
  { id: 'ev-trt', date: '2024-08-19', title: 'Pedro passou no concurso do TRT', summary: '7º lugar depois de dois anos estudando de madrugada.', personIds: ['p-pedro', 'p-roberto', 'p-helena'], messageIds: ['fam-15', 'ped-06', 'fam-18'] },
  { id: 'ev-meia', date: '2024-08-18', title: 'Primeira meia maratona, no Rio', summary: '2h04 no calor do Aterro.', personIds: ['p-leandro', 'p-patricia'], messageIds: ['cor-08', 'cor-11'] },
  { id: 'ev-paraty', date: '2024-11-13', title: 'Viagem a Paraty', summary: 'Casa Turquesa, de 13 a 16 de novembro, com passeio de barco.', personIds: ['p-thiago'], messageIds: ['thi-13', 'thi-15'] },
  { id: 'ev-ape', date: '2025-02-01', title: 'Mudança para a Vila Mariana', summary: 'Apto 52 na Domingos de Morais, contrato de 30 meses com o Seu Jorge.', personIds: ['p-jorge', 'p-roberto'], messageIds: ['fam-23', 'jor-02', 'jor-05'] },
  { id: 'ev-pix', date: '2025-03-18', title: 'Pix parcelado lançado', summary: 'No ar para toda a base; 41 mil transações na primeira semana.', personIds: ['p-vitor', 'p-renata', 'p-caio'], messageIds: ['pag-16', 'pag-19'] },
  { id: 'ev-joelho', date: '2025-05-22', title: 'Cirurgia do joelho do pai', summary: 'Correu bem. O Pedro ficou no hospital, você foi no fim de semana.', personIds: ['p-roberto', 'p-pedro'], messageIds: ['fam-28', 'ped-10', 'ped-11'] },
  { id: 'ev-juntos', date: '2025-08-16', title: 'Thiago veio morar com você', summary: 'Sem aditivo no contrato; o Seu Jorge só registrou no condomínio.', personIds: ['p-thiago', 'p-jorge'], messageIds: ['thi-21', 'jor-11', 'thi-23'] },
  { id: 'ev-bolacha', date: '2025-11-08', title: 'Adoção do Bolacha', summary: 'Gato laranja de 3 meses, da feira da Vila Mariana.', personIds: ['p-thiago'], messageIds: ['thi-25', 'thi-27'] },
  { id: 'ev-lead', date: '2026-04-30', title: 'Promoção a lead de design', summary: 'Squad de pagamentos. O Diego contou para a turma antes de você.', personIds: ['p-renata', 'p-diego', 'p-thiago'], messageIds: ['pag-31', 'tur-29', 'thi-31'] },
  { id: 'ev-gravidez', date: '2026-05-30', title: 'O Pedro contou que vai ser pai', summary: 'Você soube uma semana antes da família.', personIds: ['p-pedro', 'p-helena'], messageIds: ['ped-15', 'fam-36'] },
  { id: 'ev-casamento', date: '2026-10-17', title: 'Casamento da Bruna e do Leo', summary: 'Tiradentes, Matriz de Santo Antônio e recepção no Solar da Ponte.', personIds: ['p-bruna', 'p-leonardo', 'p-vera', 'p-camila', 'p-larissa', 'p-fe'], messageIds: ['cas-22', 'cas-26', 'cas-28'] },
]
