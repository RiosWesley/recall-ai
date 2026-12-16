import type { ImportRecord, MergeSuggestion, ProcessingJob, SavedQuestion, Settings } from './types.ts'

export const questions: SavedQuestion[] = [
  { id: 'q-contrato', question: 'Quando vence o contrato do apartamento?', askedAt: '2026-11-25T12:30:00', found: true,
    answer: 'O contrato começou em 1º de fevereiro de 2025 com prazo de 30 meses, então vence em 31 de julho de 2027. O aluguel atual é R$ 3.296, reajustado pelo IGP-M em fevereiro.',
    citedMessageIds: ['jor-02', 'jor-03', 'jor-13'] },
  { id: 'q-pao', question: 'Qual é a receita de pão de queijo da minha mãe?', askedAt: '2026-12-01T19:02:00', found: true,
    answer: '500 g de polvilho azedo, 250 ml de leite, 125 ml de óleo, 2 ovos, 200 g de queijo meia cura ralado e sal. Escalde o polvilho com leite e óleo fervendo, espere amornar antes dos ovos e asse a 180° por uns 25 minutos.',
    citedMessageIds: ['fam-12', 'fam-13'] },
  { id: 'q-pagali', question: 'Quem me indicou para a Pagali?', askedAt: '2026-09-14T10:15:00', found: true,
    answer: 'O Diego Sato, em maio de 2024. Ele mandou seu portfólio para a Renata Okada, que era a gestora da vaga.',
    citedMessageIds: ['tur-05', 'tur-07'] },
  { id: 'q-vet', question: 'Qual o nome do veterinário do Bolacha?', askedAt: '2026-12-14T07:30:00', found: false,
    answer: 'Não encontrei nada sobre isso nas suas conversas. O Bolacha aparece nas conversas com o Thiago, mas nenhuma mensagem fala de veterinário.',
    citedMessageIds: [] },
]

export const merges: MergeSuggestion[] = [
  { id: 'mg-fe', personIds: ['p-felipe', 'p-fe'], confidence: 0.86, status: 'pendente',
    reasons: [
      'Mesmo sobrenome, Andrade, e "Fê" é como a Bruna chama o Felipe',
      'O Felipe disse que perdeu o celular no carnaval; seis dias depois "Fê" entrou com número novo dizendo o mesmo',
      'Os dois nunca escreveram na mesma conversa',
    ],
    evidenceMessageIds: ['tur-27', 'tur-28', 'cas-09', 'cas-11'] },
  { id: 'mg-leo', personIds: ['p-leonardo', 'p-leandro'], confidence: 0.18, status: 'pendente',
    reasons: ['Nomes parecidos', 'Números de DDD diferentes (31 e 11) e círculos sem ninguém em comum além de você'],
    evidenceMessageIds: ['cas-05', 'cor-02'] },
]

export const imports: ImportRecord[] = [
  { id: 'imp-1', chatId: 'c-familia', fileName: 'Conversa do WhatsApp com Família Duarte.zip', importedAt: '2026-12-11T21:14:00', messageCount: 45, status: 'concluida' },
  { id: 'imp-2', chatId: 'c-turma', fileName: 'Conversa do WhatsApp com Turma Arq UFMG 2014.zip', importedAt: '2026-12-11T21:20:00', messageCount: 35, status: 'com-avisos', warning: '3 áudios não foram transcritos' },
  { id: 'imp-3', chatId: 'c-pagali', fileName: 'Conversa do WhatsApp com Produto Pagali.txt', importedAt: '2026-12-12T09:02:00', messageCount: 40, status: 'concluida' },
  { id: 'imp-4', chatId: 'c-thiago', fileName: 'Conversa do WhatsApp com Thiago.zip', importedAt: '2026-12-14T22:45:00', messageCount: 40, status: 'concluida' },
  { id: 'imp-5', chatId: 'c-jorge', fileName: 'Conversa do WhatsApp com Seu Jorge apto 52.txt', importedAt: '2026-12-04T08:30:00', messageCount: 18, status: 'com-avisos', warning: 'Contrato em PDF anexado não foi lido' },
  { id: 'imp-6', chatId: 'c-corrida', fileName: 'Conversa do WhatsApp com Corrida Ibirapuera.zip', importedAt: '2026-12-10T06:58:00', messageCount: 25, status: 'concluida' },
  { id: 'imp-7', chatId: 'c-pedro', fileName: 'Conversa do WhatsApp com Pedro.zip', importedAt: '2026-12-14T20:10:00', messageCount: 22, status: 'concluida' },
  { id: 'imp-8', chatId: 'c-casamento', fileName: 'Conversa do WhatsApp com Casamento Bruna & Leo.zip', importedAt: '2026-12-16T08:40:00', messageCount: 30, status: 'concluida' },
]

export const jobs: ProcessingJob[] = [
  { id: 'job-1', kind: 'embeddings', label: 'Indexando Casamento Bruna & Leo', chatId: 'c-casamento', status: 'em-andamento', progress: 0.64, startedAt: '2026-12-16T08:41:00', etaMinutes: 3 },
  { id: 'job-2', kind: 'extrair-fatos', label: 'Lendo fatos sobre pessoas em Casamento Bruna & Leo', chatId: 'c-casamento', status: 'na-fila', progress: 0 },
  { id: 'job-3', kind: 'reconhecer-pessoas', label: 'Procurando pessoas repetidas entre conversas', status: 'na-fila', progress: 0 },
  { id: 'job-4', kind: 'indexar', label: 'Indexando Pedro', chatId: 'c-pedro', status: 'concluido', progress: 1, startedAt: '2026-12-14T20:11:00' },
]

export const settings: Settings = {
  engine: { kind: 'local', model: 'Qwen2.5 7B Instruct (Q4_K_M)', ollamaUrl: 'http://localhost:11434', apiProvider: 'Nenhum', apiKeySet: false },
  hardware: { cpu: 'AMD Ryzen 7 5700X, 8 núcleos', ramGb: 32, gpu: 'NVIDIA GeForce RTX 3060', vramGb: 12, diskFreeGb: 214 },
  privacy: { sendAnalytics: false, storagePath: 'C:\\Users\\Marina\\AppData\\Roaming\\Recall', indexSizeMb: 182 },
  processing: { runWhenIdle: true, maxCpuPercent: 60 },
}
