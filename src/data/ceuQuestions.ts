export interface CeuQuestion {
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  reference: string;
  explanation: string;
}

export interface CeuStage {
  id: string;
  name: string;
  subtitle: string;
  verse: string;
  voiceLine: string;
  questions: CeuQuestion[];
}

export const CEU_STAGES: CeuStage[] = [
  {
    id: 'porta-da-criacao',
    name: 'Porta da Criação',
    subtitle: 'Gênesis — o princípio',
    verse: '“No princípio, Deus criou os céus e a terra.” — Gn 1:1',
    voiceLine: 'Filho, a escada começa na Criação. Responde com verdade e a porta se abrirá.',
    questions: [
      {
        question: 'Segundo Gênesis 2:2, em quantos dias Deus concluiu a obra da criação antes de descansar no sétimo dia?',
        options: ['Em cinco dias', 'Em seis dias', 'Em sete dias', 'Em quarenta dias'],
        correctIndex: 1,
        reference: 'Gn 1:1–2:3',
        explanation: 'Deus trabalhou por seis dias e descansou no sétimo, abençoando-o e santificando-o.',
      },
      {
        question: 'Qual foi o sinal que Deus colocou nas nuvens como aliança com Noé e com toda a terra após o dilúvio?',
        options: ['Um altar de pedras', 'Um ramo de oliveira', 'O arco nas nuvens', 'Uma estrela cadente'],
        correctIndex: 2,
        reference: 'Gn 9:13-16',
        explanation: 'O arco-íris é o sinal da aliança perpétua de que as águas não destruiriam mais a terra.',
      },
      {
        question: 'Quem foi vendido pelos irmãos ao Egito, interpretou os sonhos do Faraó e armazenou mantimento nos sete anos de fartura?',
        options: ['José', 'Judá', 'Benjamim', 'Rúben'],
        correctIndex: 0,
        reference: 'Gn 37; 41',
        explanation: 'José, filho de Jacó, guardou o Egito nos anos de fome e salvou também a sua casa.',
      },
      {
        question: 'Quantos anos tinha Abraão quando Isaque lhe nasceu, segundo Gênesis 21:5?',
        options: ['Setenta e cinco anos', 'Noventa anos', 'Cem anos', 'Cento e trinta anos'],
        correctIndex: 2,
        reference: 'Gn 21:5',
        explanation: 'Sara deu à luz quando Abraão tinha cem anos, cumprindo a promessa feita quando ele tinha 75.',
      },
      {
        question: 'Quem lutou a noite inteira no vau do Jaboque e, ao romper da aurora, recebeu o novo nome de Israel?',
        options: ['Esaú', 'Isaque', 'Jacó', 'José'],
        correctIndex: 2,
        reference: 'Gn 32:24-30',
        explanation: 'Jacó lutou com o Ser até à aurora, mancou da coxa e foi chamado Israel.',
      },
      {
        question: 'O que Deus pôs a leste do jardim do Éden para guardar o caminho da árvore da vida, depois da queda?',
        options: ['Um rio de águas vivas', 'Querubins e uma espada flamejante', 'Uma muralha de ouro', 'Serafins com trombetas'],
        correctIndex: 1,
        reference: 'Gn 3:24',
        explanation: 'Deus colocou querubins e a espada flamejante que se movia em todas as direções.',
      },
    ],
  },
  {
    id: 'porta-do-exodo',
    name: 'Porta do Êxodo',
    subtitle: 'Êxodo e Números — libertação e Lei',
    verse: '“Eu sou o Senhor, teu Deus, que te tirei da terra do Egito, da casa da servidão.” — Êx 20:2',
    voiceLine: 'Aqui o caminho passou pelo deserto. Não temas: Eu guio quem persevera.',
    questions: [
      {
        question: 'Qual foi a décima e última praga enviada sobre o Egito antes da libertação de Israel?',
        options: ['A morte dos animais', 'As trevas sobre a terra', 'A morte dos primogênitos', 'O granizo de fogo'],
        correctIndex: 2,
        reference: 'Êx 11–12',
        explanation: 'Naquela noite passaram a Páscoa: o sangue nos umbrais livrou Israel, e o primogênito do Egito morreu.',
      },
      {
        question: 'Ao descer do monte e ver o bezerro de ouro, quantas tábuas da Lei Moisés lançou ao chão e quebrou?',
        options: ['Uma', 'Duas', 'Três', 'Dez'],
        correctIndex: 1,
        reference: 'Êx 32:19',
        explanation: 'Moisés quebrou as duas tábuas escritas pelo dedo de Deus, tomadas de ira contra a idolatria.',
      },
      {
        question: 'Quem foi consagrado com vestes santas para servir como primeiro sumo sacerdote de Israel?',
        options: ['Nadabe', 'Eleazar', 'Hur', 'Arão'],
        correctIndex: 3,
        reference: 'Êx 28:1-3',
        explanation: 'Deus ordenou separar Arão e os seus filhos para o sacerdócio, com vestes para glória e formosura.',
      },
      {
        question: 'Por que a geração que saiu do Egito andou quarenta anos no deserto antes de entrar na terra prometida?',
        options: ['Pela idolatria durante quarenta dias', 'Um ano por cada dia dos quarenta dias de espionagem', 'Pela demora na travessia do Jordão', 'Por castigo do pecado de Arão'],
        correctIndex: 1,
        reference: 'Nm 14:33-34',
        explanation: 'Deus decretou um ano por cada dia em que os espias espiaram a terra: quarenta anos de peregrinação.',
      },
      {
        question: 'De que material era feita a serpente que Moisés levantou numa haste no deserto para curar os mordidos?',
        options: ['De ouro', 'De prata', 'De bronze', 'De madeira de acácia'],
        correctIndex: 2,
        reference: 'Nm 21:8-9',
        explanation: '“Faze uma serpente de bronze e põe-na sobre uma haste”: quem a olhasse, viveria.',
      },
      {
        question: 'Quantos espias foram enviados a Canaã por Moisés, e quantos deles creram que Deus daria a terra?',
        options: ['Doze enviados; dois creram', 'Dez enviados; dois creram', 'Doze enviados; dez creram', 'Setenta enviados; dois creram'],
        correctIndex: 0,
        reference: 'Nm 13–14',
        explanation: 'Doze espias foram; só Josué e Calebe permaneceram firmes na promessa.',
      },
    ],
  },
  {
    id: 'porta-dos-reis',
    name: 'Porta dos Reis e Profetas',
    subtitle: 'Juízes, Reis e Profetas',
    verse: '“A quem enviarei, e quem há de ir por nós?” E eu disse: “Eis-me aqui, envia-me a mim.” — Is 6:8',
    voiceLine: 'Reis caíram e profetas levantaram-se. Escuta bem, porque pouco é dedicado à verdade.',
    questions: [
      {
        question: 'Com apenas trezentos homens, quem libertou Israel dos midianitas reduzindo o exército por ordem de Deus?',
        options: ['Sansão', 'Gideão', 'Déborah', 'Baraque'],
        correctIndex: 1,
        reference: 'Jz 7:1-7',
        explanation: 'Deus reduziu o exército de Gideão a trezentos para que Israel não se gabasse contra Ele.',
      },
      {
        question: 'Pressionando as duas colunas centrais do templo, quem derrubou o templo de Dagom e morreu com ele?',
        options: ['Sansão', 'Samuel', 'Jonas', 'Eúde'],
        correctIndex: 0,
        reference: 'Jz 16:29-30',
        explanation: 'Sansão, já cego, reteve as colunas do meio e deitou por terra casa e filisteus — e a si mesmo.',
      },
      {
        question: 'Quem ungiu primeiro Saul e depois Davi como reis sobre Israel?',
        options: ['Natã', 'Gade', 'Elias', 'Samuel'],
        correctIndex: 3,
        reference: '1Sm 10:1; 16:13',
        explanation: 'O profeta Samuel derramou o azeite sobre Saul e, anos depois, sobre Davi em Belém.',
      },
      {
        question: 'Qual rei construiu a Casa de Deus em Jerusalém, o primeiro templo?',
        options: ['David', 'Salomão', 'Ezequias', 'Josias'],
        correctIndex: 1,
        reference: '1Rs 5–6; 2Cr 3',
        explanation: 'David preparou os materiais; Salomão edificou o templo no quarto ano do seu reinado.',
      },
      {
        question: 'Qual profeta foi levado ao céu num redemoinho, com carruagem e cavalos de fogo?',
        options: ['Eliseu', 'Isaías', 'Jeremias', 'Elias'],
        correctIndex: 3,
        reference: '2Rs 2:11',
        explanation: 'Enquanto Elias e Eliseu falavam, separaram-nos: Elias subiu ao céu num redemoinho.',
      },
      {
        question: 'Qual profeta recebeu de Deus a ordem de casar-se com uma mulher infiel, como sinal para Israel?',
        options: ['Oseias', 'Amós', 'Miqueias', 'Abdias'],
        correctIndex: 0,
        reference: 'Os 1:2-3',
        explanation: 'Oseias tomou Gômer, filha de Diblaim, profetizando a infidelidade de Israel para com Deus.',
      },
    ],
  },
  {
    id: 'porta-da-sabedoria',
    name: 'Porta da Sabedoria',
    subtitle: 'Salmos, Jó e Daniel',
    verse: '“O temor do Senhor é o princípio da sabedoria.” — Pv 9:10',
    voiceLine: 'A sabedoria pede mais que memória: pede temor. Pensa antes de responder.',
    questions: [
      {
        question: 'De quem são reconhecidos a maioria dos Salmos (cerca de setenta e três), escritos ao longo da sua vida?',
        options: ['Moisés', 'Ezequias', 'Asafe', 'Davi'],
        correctIndex: 3,
        reference: 'Sl 3–59 (inscrições)',
        explanation: 'As inscrições atribuem ao rei Davi a maior parte dos salmos do livro.',
      },
      {
        question: 'Segundo o Salmo 19:1, o que os céus manifestam e o firmamento anuncia?',
        options: ['A ira de Deus', 'A glória de Deus', 'O juízo final', 'A queda dos anjos'],
        correctIndex: 1,
        reference: 'Sl 19:1',
        explanation: '“Os céus declaram a glória de Deus e o firmamento anuncia a obra das suas mãos.”',
      },
      {
        question: 'Quantos filhos Jó perdeu no mesmo dia em que Satanás o provou, segundo Jó 1:18-19?',
        options: ['Sete filhos', 'Três filhos', 'Dez filhos (sete homens e três mulheres)', 'Doze filhos'],
        correctIndex: 2,
        reference: 'Jó 1:2,18-19',
        explanation: 'Jó tinha sete filhos e três filhas; todos morreram na mesma calamidade — Jó adorou na mesma hora.',
      },
      {
        question: 'Quem interpretou as palavras “MENE, TEQUEL, PERES” escritas na parede do palácio de Belsazar?',
        options: ['Daniel', 'Ezequiel', 'Jeremias', 'Hanani'],
        correctIndex: 0,
        reference: 'Dn 5:25-28',
        explanation: 'Daniel contou, pesou e dividiu o reino: Deus contou os dias de Belsazar e o entregou aos medos.',
      },
      {
        question: 'Por quantos dias Israel rodeou Jericó uma vez por dia, e no sétimo dia rodeou sete vezes antes do muro cair?',
        options: ['Três dias', 'Seis dias', 'Sete dias', 'Dez dias'],
        correctIndex: 2,
        reference: 'Js 6:3-5,15-16',
        explanation: 'Seis dias uma volta; no sétimo, sete voltas, o toque das trombetas e o grito do exército derribou o muro.',
      },
      {
        question: 'O que Salomão pediu a Deus em Gibeão, em vez de longas riquezas, honra ou morte dos inimigos?',
        options: ['Força para a guerra', 'Um coração entendido, para julgar o povo', 'O trono de David para sempre', 'Riquezas e glória'],
        correctIndex: 1,
        reference: '1Rs 3:5-9',
        explanation: 'Pediu sabedoria para discernir o bem e o mal; Deus lhe deu sabedoria, riquezas e honra.',
      },
    ],
  },
  {
    id: 'porta-de-jesus',
    name: 'Porta de Jesus',
    subtitle: 'Os Evangelhos — vida e milagres',
    verse: '“Eu sou o caminho, e a verdade, e a vida.” — Jo 14:6',
    voiceLine: 'Agora caminhas com Jesus entre aldeias e mares. Cada resposta é um passo do caminho.',
    questions: [
      {
        question: 'Em que localidade Jesus transformou água em vinho, no terceiro dia de um casamento?',
        options: ['Belém', 'Nazaré', 'Caná da Galileia', 'Cafarnaum'],
        correctIndex: 2,
        reference: 'Jo 2:1-11',
        explanation: 'Em Caná, a água das seis talhas de pedra tornou-se vinho melhor que o primeiro.',
      },
      {
        question: 'Com quantos pães e peixes Jesus alimentou os cinco mil homens, além de mulheres e crianças?',
        options: ['Cinco pães e dois peixes', 'Sete pães e dois peixes', 'Dois pães e cinco peixes', 'Cinco pães e cinco peixes'],
        correctIndex: 0,
        reference: 'Mt 14:17-21',
        explanation: 'O rapaz tinha cinco pães de cevada e dois peixes; sobraram doze cestos de pedaços.',
      },
      {
        question: 'De quantos dias foi o jejum de Jesus no deserto durante a tentação?',
        options: ['Trinta dias', 'Quarenta dias', 'Quatro dias', 'Vinte e um dias'],
        correctIndex: 1,
        reference: 'Mt 4:2',
        explanation: '“E, tendo jejuado quarenta dias e quarenta noites, depois teve fome.”',
      },
      {
        question: 'Quem exclamou a Jesus ressurreto: “Senhor meu, e Deus meu!”?',
        options: ['Pedro', 'João', 'Tomé', 'André'],
        correctIndex: 2,
        reference: 'Jo 20:28',
        explanation: 'Tomé, que não estava presente na primeira aparição, confessou a divindade de Cristo.',
      },
      {
        question: 'Quem negou Jesus três vezes antes que o galo cantasse, na mesma noite da prisão?',
        options: ['Tiago', 'Judas', 'Pedro', 'Mateus'],
        correctIndex: 2,
        reference: 'Mt 26:69-75',
        explanation: 'Pedro negou três vezes, saiu chorando amargamente quando o galo cantou.',
      },
      {
        question: 'Quem foi a primeira discípula que, de manhã cedinho no túmulo vazio, correu a anunciar aos discípulos que Jesus ressuscitara?',
        options: ['Maria, mãe de Jesus', 'Maria Madalena', 'Marta de Betânia', 'Eunice'],
        correctIndex: 1,
        reference: 'Jo 20:1,11-18',
        explanation: 'Maria Madalena foi ao sepulcro antes de amanhecer e foi a primeira enviada a anunciar a ressurreição.',
      },
    ],
  },
  {
    id: 'porta-da-cruz',
    name: 'Porta da Cruz e do Espírito',
    subtitle: 'Paixão, ressurreição e Atos',
    verse: '“Erecebereis a virtude do Espírito Santo... e ser-me-eis testemunhas.” — At 1:8',
    voiceLine: 'Perto da cruz muitos fugiram. Fica e responde: a verdade não foge.',
    questions: [
      {
        question: 'Em que jardim Jesus orou: “Meu Pai, se for possível, passe de mim este cálice... não seja como eu quero, e sim como tu queres”?',
        options: ['Jardim do Éden', 'Getsêmani', 'Betânia', 'Monte das Bem-Aventuranças'],
        correctIndex: 1,
        reference: 'Mt 26:36-39',
        explanation: 'No Getsêmani, Jesus agonizou em oração na véspera da cruz.',
      },
      {
        question: 'Quem foi obrigado pelos soldados a carregar a cruz de Jesus, vindo do campo?',
        options: ['José de Arimateia', 'Simão de Cirene', 'Nicodemos', 'Zaqueu'],
        correctIndex: 1,
        reference: 'Lc 23:26',
        explanation: 'Simão de Cirene, pai de Alexandre e Rufo, carregou a cruz atrás de Jesus.',
      },
      {
        question: 'Com as trinta peças de prata da traição, que campo foi comprado e ficou chamado Acéldama (“campo de sangue”)?',
        options: ['O campo dos oleiros para estrangeiros', 'O campo do sepulcro novo', 'O campo de Haceldama dos sacerdotes', 'Campo comprado pelos escribas'],
        correctIndex: 0,
        reference: 'Mt 27:3-8; At 1:18-19',
        explanation: 'Os principais sacerdotes compraram com o preço do sangue o campo do oleiro, para sepultura de estrangeiros.',
      },
      {
        question: 'No dia de Pentecostes, quantas pessoas foram acrescentadas após o sermão de Pedro, segundo Atos 2:41?',
        options: ['Cerca de trezentas', 'Cerca de três mil', 'Cerca de cinco mil', 'Cerca de doze mil'],
        correctIndex: 1,
        reference: 'At 2:41',
        explanation: '“E naquele dia agregaram-se quase três mil almas.”',
      },
      {
        question: 'Quem foi o primeiro mártir cristão, apedrejado enquanto orava “Senhor Jesus, recebe o meu espírito”?',
        options: ['Tiago, irmão de João', 'Paulo de Tarso', 'Estêvão', 'Filipe'],
        correctIndex: 2,
        reference: 'At 6–7',
        explanation: 'Estêvão, cheio de fé e do Espírito Santo, foi o primeiro a morrer pela fé em Cristo.',
      },
      {
        question: 'Quem, com sua mulher Safira, caiu morto por reter parte do preço da venda de uma propriedade e mentir ao Espírito Santo?',
        options: ['Ananias', 'Barnabé', 'Josef', 'Midias'],
        correctIndex: 0,
        reference: 'At 5:1-10',
        explanation: 'Ananias e Safira mentiram sobre o valor da venda; grande temor tomou toda a igreja.',
      },
    ],
  },
  {
    id: 'porta-do-ceu',
    name: 'Porta do Céu',
    subtitle: 'Apocalipse — a última porta',
    verse: '“E olhei, e eis uma porta aberta no céu...” — Ap 4:1',
    voiceLine: 'A última porta se abre para o Trono. Responde fielmente, e entra no gozo do teu Senhor.',
    questions: [
      {
        question: 'Segundo Apocalipse 22:1, o rio de água da vida, puro como cristal, procede de onde?',
        options: ['Do mar de vidro', 'Do trono de Deus e do Cordeiro', 'Do jardim do Éden restaurado', 'Da fonte de Israel'],
        correctIndex: 1,
        reference: 'Ap 22:1',
        explanation: 'O rio procede do trono de Deus e do Cordeiro, na Nova Jerusalém.',
      },
      {
        question: 'O que João viu descer do céu, da parte de Deus, segundo Apocalipse 21:2?',
        options: ['Um exército de anjos', 'A Nova Jerusalém, como noiva adornada para o seu esposo', 'Uma cidade de ouro sem portas', 'O templo com o Santo dos Santos'],
        correctIndex: 1,
        reference: 'Ap 21:2',
        explanation: 'João viu a cidade santa descer adornada como esposa preparada para o marido.',
      },
      {
        question: 'Diante do trono, segundo Apocalipse 4, quem são os vinte e quatro anciãos que lançam as suas coroas?',
        options: ['Os doze apóstolos e os doze patriarcas', 'Vinte e quatro reis da terra', 'Vinte e quatro anciãos assentados em tronos, de branco vestidos', 'Os chefes das nações'],
        correctIndex: 2,
        reference: 'Ap 4:4,10-11',
        explanation: 'Estavam vinte e quatro tronos com anciãos de vestes brancas e coroas de ouro, adorando o que vive para sempre.',
      },
      {
        question: 'O que Jesus disse ser necessário a Nicodemos para entrar no reino de Deus, em João 3:5?',
        options: ['Nascer de novo, da água e do Espírito', 'Guardar toda a Lei', 'Fazer grandes obras', 'Ser circuncidado'],
        correctIndex: 0,
        reference: 'Jo 3:3-5',
        explanation: '“Quem não nascer da água e do Espírito não pode entrar no reino de Deus.”',
      },
      {
        question: 'Quem declara em Apocalipse 22:20: “Certamente cedo venho”?',
        options: ['O anjo da igreja', 'João, o vidente', 'Jesus', 'O Espírito e a noiva'],
        correctIndex: 2,
        reference: 'Ap 22:20',
        explanation: 'Jesus testifica: “Eis que cedo venho” — e João responde: “Amém, vem, Senhor Jesus!”',
      },
      {
        question: 'Segundo Mateus 25:34, o que o Rei dirá aos benditos à sua direita?',
        options: ['“Apartai-vos de mim, malditos”', '“Ficai de fora, até vos purificardes”', '“Vinde, benditos de meu Pai, herdai o reino que vos está preparado”', '“Entrai, mas servireis setecentos anos”'],
        correctIndex: 2,
        reference: 'Mt 25:34',
        explanation: '“Vinde, benditos de meu Pai, possuí por herança o reino que vos está preparado desde a fundação do mundo.”',
      },
    ],
  },
];

export const CEU_FINAL_QUESTION_COUNT = CEU_STAGES.reduce((sum, s) => sum + s.questions.length, 0);
