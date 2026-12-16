import type { Chat } from './types.ts'

export const chats: Chat[] = [
  { id: 'c-familia', name: 'Família Duarte', kind: 'grupo', circle: 'familia', importId: 'imp-1',
    memberIds: ['p-marina', 'p-helena', 'p-roberto', 'p-pedro', 'p-cida', 'p-julia'] },
  { id: 'c-turma', name: 'Turma Arq UFMG 2014', kind: 'grupo', circle: 'faculdade', importId: 'imp-2',
    memberIds: ['p-marina', 'p-bruna', 'p-diego', 'p-larissa', 'p-felipe', 'p-camila', 'p-gustavo'] },
  { id: 'c-pagali', name: 'Produto Pagali', kind: 'grupo', circle: 'trabalho', importId: 'imp-3',
    memberIds: ['p-marina', 'p-renata', 'p-caio', 'p-aline', 'p-vitor', 'p-otavio', 'p-diego'] },
  { id: 'c-thiago', name: 'Thiago', kind: 'direta', circle: 'casa', importId: 'imp-4',
    memberIds: ['p-marina', 'p-thiago'] },
  { id: 'c-jorge', name: 'Seu Jorge, apto 52', kind: 'direta', circle: 'casa', importId: 'imp-5',
    memberIds: ['p-marina', 'p-jorge'] },
  { id: 'c-corrida', name: 'Corrida Ibirapuera', kind: 'grupo', circle: 'corrida', importId: 'imp-6',
    memberIds: ['p-marina', 'p-patricia', 'p-leandro', 'p-sofia', 'p-thiago'] },
  { id: 'c-pedro', name: 'Pedro', kind: 'direta', circle: 'familia', importId: 'imp-7',
    memberIds: ['p-marina', 'p-pedro'] },
  { id: 'c-casamento', name: 'Casamento Bruna & Leo', kind: 'grupo', circle: 'faculdade', importId: 'imp-8',
    memberIds: ['p-marina', 'p-bruna', 'p-leonardo', 'p-vera', 'p-camila', 'p-larissa', 'p-fe'] },
]
