import type { Person } from './types.ts'

export const USER_ID = 'p-marina'

export const people: Person[] = [
  { id: 'p-marina', name: 'Marina Duarte', relation: 'Você', circle: 'casa', phone: '+55 11 9•••• 4410', isUser: true },
  // família (Belo Horizonte)
  { id: 'p-helena', name: 'Helena Duarte', relation: 'Mãe', circle: 'familia', phone: '+55 31 9•••• 2087' },
  { id: 'p-roberto', name: 'Roberto Duarte', relation: 'Pai', circle: 'familia', phone: '+55 31 9•••• 7731' },
  { id: 'p-pedro', name: 'Pedro Duarte', relation: 'Irmão', circle: 'familia', phone: '+55 31 9•••• 5502' },
  { id: 'p-cida', name: 'Cida Lemos', relation: 'Tia', circle: 'familia', phone: '+55 31 9•••• 1196' },
  { id: 'p-julia', name: 'Júlia Lemos', relation: 'Prima', circle: 'familia', phone: '+55 31 9•••• 8820' },
  // faculdade (Arquitetura UFMG)
  { id: 'p-bruna', name: 'Bruna Castilho', relation: 'Amiga da faculdade', circle: 'faculdade', phone: '+55 31 9•••• 3345' },
  { id: 'p-diego', name: 'Diego Sato', relation: 'Amigo da faculdade e colega', circle: 'faculdade', phone: '+55 11 9•••• 6619' },
  { id: 'p-larissa', name: 'Larissa Nunes', relation: 'Amiga da faculdade', circle: 'faculdade', phone: '+55 21 9•••• 4472' },
  { id: 'p-felipe', name: 'Felipe Andrade', relation: 'Amigo da faculdade', circle: 'faculdade', phone: '+55 31 9•••• 9013' },
  { id: 'p-fe', name: 'Fê Andrade', relation: 'Participante do grupo do casamento', circle: 'faculdade', phone: '+55 31 9•••• 0270' },
  { id: 'p-camila', name: 'Camila Rocha', relation: 'Amiga da faculdade', circle: 'faculdade', phone: '+55 31 9•••• 5588' },
  { id: 'p-gustavo', name: 'Gustavo Pinheiro', relation: 'Amigo da faculdade', circle: 'faculdade', phone: '+55 31 9•••• 2264' },
  { id: 'p-leonardo', name: 'Leonardo Prado', relation: 'Noivo da Bruna', circle: 'faculdade', phone: '+55 31 9•••• 7104' },
  { id: 'p-vera', name: 'Vera Castilho', relation: 'Mãe da Bruna', circle: 'faculdade', phone: '+55 31 9•••• 6631' },
  // trabalho (Pagali)
  { id: 'p-renata', name: 'Renata Okada', relation: 'Gestora', circle: 'trabalho', phone: '+55 11 9•••• 3008' },
  { id: 'p-caio', name: 'Caio Bittencourt', relation: 'Colega, desenvolvedor', circle: 'trabalho', phone: '+55 11 9•••• 9241' },
  { id: 'p-aline', name: 'Aline Ferraz', relation: 'Colega, designer', circle: 'trabalho', phone: '+55 11 9•••• 1157' },
  { id: 'p-vitor', name: 'Vitor Lago', relation: 'Colega, produto', circle: 'trabalho', phone: '+55 11 9•••• 8862' },
  { id: 'p-otavio', name: 'Otávio Reis', relation: 'Colega, operações', circle: 'trabalho', phone: '+55 11 9•••• 4390' },
  // corrida
  { id: 'p-patricia', name: 'Patrícia Gomes', relation: 'Treinadora da corrida', circle: 'corrida', phone: '+55 11 9•••• 7725' },
  { id: 'p-leandro', name: 'Leandro Vaz', relation: 'Amigo da corrida', circle: 'corrida', phone: '+55 11 9•••• 5136' },
  { id: 'p-sofia', name: 'Sofia Mendes', relation: 'Amiga da corrida', circle: 'corrida', phone: '+55 11 9•••• 2649' },
  // casa
  { id: 'p-thiago', name: 'Thiago Ramos', relation: 'Namorado', circle: 'casa', phone: '+55 11 9•••• 6073' },
  { id: 'p-jorge', name: 'Jorge Valadares', relation: 'Proprietário do apartamento', circle: 'casa', phone: '+55 11 9•••• 0418' },
]

export const circleLabels: Record<Person['circle'], string> = {
  familia: 'Família',
  faculdade: 'Faculdade',
  trabalho: 'Trabalho',
  corrida: 'Corrida',
  casa: 'Casa',
}
