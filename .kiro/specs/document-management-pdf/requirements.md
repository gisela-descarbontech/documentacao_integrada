# Requirements Document

## Introduction

Este documento define os requisitos para o módulo de Gestão de Documentos com geração de PDF consolidado. O sistema é uma aplicação web destinada à equipe de logística de biodiesel da Raizen, que recebe múltiplos documentos em papel para cada operação de entrega de produto. O módulo permite digitalizar, extrair dados automaticamente, agrupar documentos por produto e gerar um PDF consolidado com capa e todos os documentos relacionados.

## Glossary

- **Sistema_Web**: Aplicação web de gestão de documentos para operações logísticas de biodiesel
- **Módulo_Digitalização**: Componente responsável pela captura de imagens de documentos via câmera ou upload de arquivo digitalizado
- **Motor_OCR**: Componente de reconhecimento óptico de caracteres responsável pela extração automática de dados dos documentos digitalizados
- **Gerador_PDF**: Componente responsável pela montagem e geração do PDF consolidado com capa e documentos agrupados
- **Operação**: Uma entrega de produto que possui um conjunto de documentos associados (SAT, Boletim de Conformidade, NF-e, Certificado de Qualidade)
- **Relatório_SAT**: Relatório de descarga do caminhão contendo dados de movimentação de produto, volumes manifestados e recebidos
- **Boletim_Conformidade**: Laudo de análise laboratorial (Analysis Brasil) com parâmetros de qualidade do produto
- **NF-e**: Nota Fiscal Eletrônica, documento fiscal da operação de compra/transporte
- **Certificado_Qualidade_Biodiesel**: Laudo de análise do biodiesel emitido pela Potencial Agro
- **Produto**: Classificação do combustível associado à operação (ex.: BDB100, Diesel S10B, Biodiesel B100)
- **Capa_PDF**: Página inicial do PDF consolidado contendo informações resumidas da operação e lista de documentos incluídos
- **Usuário**: Operador da equipe de logística que utiliza o sistema para digitalizar e gerenciar documentos

## Requirements

### Requirement 1: Upload e Digitalização de Documentos

**User Story:** Como Usuário, eu quero capturar documentos em papel via câmera ou upload de arquivo, para que eu possa digitalizar os documentos recebidos em cada operação.

#### Acceptance Criteria

1. THE Sistema_Web SHALL fornecer uma interface de upload que aceite arquivos nos formatos PDF, JPEG e PNG, permitindo o envio de até 10 arquivos por operação
2. WHEN o Usuário acionar a captura por câmera, THE Módulo_Digitalização SHALL abrir a câmera do dispositivo e permitir a captura de imagem do documento com resolução mínima de 1920x1080 pixels, salvando a imagem no formato JPEG
3. WHEN o Usuário realizar o upload de um arquivo, THE Módulo_Digitalização SHALL validar que o arquivo possui formato suportado (PDF, JPEG, PNG) e tamanho máximo de 20MB
4. IF o Usuário enviar um arquivo com formato não suportado, THEN THE Sistema_Web SHALL exibir mensagem de erro informando os formatos aceitos (PDF, JPEG, PNG)
5. IF o Usuário enviar um arquivo que exceda 20MB, THEN THE Sistema_Web SHALL exibir mensagem de erro informando o limite de tamanho de 20MB
6. WHEN o upload for concluído com sucesso, THE Sistema_Web SHALL exibir uma pré-visualização do documento digitalizado em até 5 segundos
7. IF a câmera do dispositivo estiver indisponível ou o Usuário negar a permissão de acesso, THEN THE Sistema_Web SHALL exibir mensagem informando a indisponibilidade da câmera e oferecer a opção de upload de arquivo como alternativa

### Requirement 2: Classificação de Tipo de Documento

**User Story:** Como Usuário, eu quero classificar cada documento digitalizado por tipo (Relatório SAT, Boletim de Conformidade, NF-e, Certificado de Qualidade Biodiesel), para que o sistema organize os documentos corretamente.

#### Acceptance Criteria

1. WHEN o Usuário realizar o upload de um documento, THE Sistema_Web SHALL apresentar as seguintes opções de classificação em lista de seleção única: Relatório SAT, Boletim de Conformidade, NF-e e Certificado de Qualidade Biodiesel
2. IF o Usuário tentar confirmar o upload sem selecionar um tipo de documento, THEN THE Sistema_Web SHALL impedir o envio e exibir mensagem de erro indicando que a seleção de tipo é obrigatória
3. WHEN o Usuário selecionar o tipo de documento e confirmar o upload, THE Sistema_Web SHALL associar o tipo selecionado ao documento digitalizado e exibir confirmação visual da classificação atribuída
4. WHILE o upload não estiver confirmado, THE Sistema_Web SHALL permitir que o Usuário altere o tipo de documento selecionado

### Requirement 3: Extração Automática de Dados via OCR

**User Story:** Como Usuário, eu quero que o sistema extraia automaticamente os dados-chave dos documentos digitalizados, para que eu não precise inserir informações manualmente.

#### Acceptance Criteria

1. WHEN um Relatório SAT for digitalizado, THE Motor_OCR SHALL extrair os campos: número do relatório, data, placa do veículo, produto, volume manifestado e volume recebido, com acurácia mínima de 95% por campo
2. WHEN um Boletim de Conformidade for digitalizado, THE Motor_OCR SHALL extrair os campos: número do boletim, data da análise, produto analisado e resultado de conformidade, com acurácia mínima de 95% por campo
3. WHEN uma NF-e for digitalizada, THE Motor_OCR SHALL extrair os campos: número da nota, data de emissão, CNPJ do emitente, produto, quantidade e valor total, com acurácia mínima de 95% por campo
4. WHEN um Certificado de Qualidade Biodiesel for digitalizado, THE Motor_OCR SHALL extrair os campos: número do certificado, data, lote, produto e resultado da análise, com acurácia mínima de 95% por campo
5. WHEN a extração de dados for concluída, THE Sistema_Web SHALL apresentar os dados extraídos ao Usuário em até 3 segundos, destacando visualmente os campos com nível de confiança abaixo de 90%, e disponibilizar uma ação explícita de confirmação dos dados
6. WHILE o Usuário estiver na tela de revisão de dados extraídos, THE Sistema_Web SHALL permitir a edição manual de qualquer campo extraído antes da confirmação
7. IF o Motor_OCR não conseguir extrair um ou mais campos de um documento, THEN THE Sistema_Web SHALL sinalizar os campos não extraídos como pendentes de preenchimento manual e exibir mensagem indicando falha parcial ou total da extração

### Requirement 4: Agrupamento de Documentos por Produto

**User Story:** Como Usuário, eu quero que os documentos sejam agrupados por produto, para que eu possa visualizar todos os documentos relacionados a um mesmo produto de forma organizada.

#### Acceptance Criteria

1. THE Sistema_Web SHALL agrupar os documentos digitalizados pelo campo Produto extraído ou informado manualmente
2. WHEN o Usuário acessar a lista de documentos, THE Sistema_Web SHALL exibir os documentos organizados por grupo de Produto em ordem alfabética pelo nome do Produto (ex.: BDB100, Biodiesel B100, Diesel S10B)
3. WHEN um documento for associado a um Produto, THE Sistema_Web SHALL exibir o documento dentro do grupo correspondente, permitindo que um mesmo documento apareça em apenas um grupo de Produto
4. IF um documento não possuir valor no campo Produto, THEN THE Sistema_Web SHALL exibir o documento em um grupo denominado "Sem Produto" ao final da lista de grupos
5. THE Sistema_Web SHALL permitir que o Usuário filtre os documentos selecionando um ou mais Produtos a partir da lista de Produtos disponíveis
6. IF o filtro por Produto aplicado não retornar nenhum documento, THEN THE Sistema_Web SHALL exibir uma mensagem informando que nenhum documento foi encontrado para o Produto selecionado

### Requirement 5: Geração de PDF Consolidado com Capa

**User Story:** Como Usuário, eu quero gerar um PDF consolidado contendo uma capa e todos os documentos de um grupo de produto, para que eu tenha um dossiê completo da operação em formato digital.

#### Acceptance Criteria

1. WHEN o Usuário solicitar a geração do PDF consolidado para um grupo de Produto, THE Gerador_PDF SHALL criar um arquivo PDF único contendo todos os documentos do grupo selecionado em até 60 segundos
2. THE Gerador_PDF SHALL incluir uma Capa_PDF como primeira página do PDF consolidado
3. THE Capa_PDF SHALL conter: nome do Produto, lista de documentos incluídos com seus respectivos tipos, data e hora de geração no formato dd/MM/yyyy HH:mm, e código identificador da operação
4. THE Gerador_PDF SHALL ordenar os documentos no PDF consolidado na seguinte sequência: Capa, Relatório SAT, Boletim de Conformidade, NF-e, Certificado de Qualidade Biodiesel
5. WHEN o PDF consolidado for gerado com sucesso, THE Sistema_Web SHALL disponibilizar o arquivo para download imediato e manter o arquivo disponível por no mínimo 24 horas
6. IF algum tipo de documento estiver ausente no grupo, THEN THE Sistema_Web SHALL exibir uma mensagem listando os documentos faltantes e permitir que o Usuário escolha entre gerar o PDF parcial (sem os documentos ausentes) ou cancelar a geração
7. IF a geração do PDF falhar por erro técnico, THEN THE Sistema_Web SHALL exibir uma mensagem de erro indicando a falha na geração e permitir que o Usuário tente novamente

### Requirement 6: Visualização e Gestão de Operações

**User Story:** Como Usuário, eu quero visualizar o status de completude dos documentos de cada operação, para que eu saiba quais documentos ainda precisam ser digitalizados.

#### Acceptance Criteria

1. THE Sistema_Web SHALL exibir um painel com a lista de grupos de Produto, apresentando para cada grupo o progresso de digitalização no formato "X de Y documentos digitalizados", onde Y é o total de tipos de documento exigidos para o grupo (máximo de 4 tipos) e X é a quantidade já digitalizada
2. WHEN o Usuário acessar um grupo de Produto, THE Sistema_Web SHALL listar todos os tipos de documento exigidos para aquele grupo, identificando cada um com o estado "digitalizado" ou "pendente"
3. THE Sistema_Web SHALL classificar visualmente cada grupo de Produto em um dos seguintes estados de completude: "completo" (todos os documentos digitalizados), "parcial" (ao menos 1 documento digitalizado) ou "pendente" (nenhum documento digitalizado)
4. IF o Sistema_Web não conseguir carregar os dados de documentação dos grupos, THEN THE Sistema_Web SHALL exibir uma mensagem de erro indicando a indisponibilidade dos dados e oferecer a opção de tentar novamente

### Requirement 7: Armazenamento de Documentos

**User Story:** Como Usuário, eu quero que os documentos digitalizados sejam armazenados de forma segura, para que eu possa acessá-los posteriormente.

#### Acceptance Criteria

1. WHEN um documento for digitalizado com sucesso, THE Sistema_Web SHALL armazenar o arquivo original e os dados extraídos de forma persistente, mantendo a associação entre o arquivo e seus dados extraídos, em no máximo 30 segundos após a conclusão da digitalização
2. THE Sistema_Web SHALL manter o histórico de todos os documentos digitalizados por um período mínimo de 5 anos, exibindo a lista ordenada por data de digitalização (mais recente primeiro) e apresentando para cada documento: nome do arquivo, data de digitalização e tipo de documento
3. THE Sistema_Web SHALL permitir que o Usuário visualize qualquer documento previamente digitalizado, exibindo tanto o arquivo original quanto os dados extraídos associados
4. IF ocorrer falha durante o armazenamento, THEN THE Sistema_Web SHALL exibir mensagem de erro indicando a falha no armazenamento, preservar o arquivo enviado pelo Usuário e permitir nova tentativa de upload por até 3 tentativas consecutivas
5. IF o Usuário exceder o limite de 3 tentativas consecutivas de armazenamento sem sucesso, THEN THE Sistema_Web SHALL orientar o Usuário a tentar novamente mais tarde e registrar a falha para análise
