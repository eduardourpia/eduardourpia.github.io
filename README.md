# Urpia Corretores · Gestão Imobiliária
Vitrine responsiva e administração de imóveis/CRM em português, para GitHub Pages + Supabase.
## Ativação (antes de uso comercial)
1. Crie um projeto Supabase dedicado. No SQL Editor execute `supabase/schema.sql` uma vez; cria tabelas, políticas RLS, bucket público de fotos (somente imagens de anúncios) e importa sete imóveis originais. Valores e textos são os do catálogo anterior; revise preços, quartos e situações antes de divulgar.
2. Em Authentication > Users, crie o administrador com e-mail e senha forte. Desative cadastros públicos em Authentication. Copie o UUID e execute `insert into private.admins(user_id) values ('UUID-DO-USUARIO');` no SQL Editor. Não publique a senha.
3. Edite `config.js` com URL HTTPS do projeto e chave **publishable** (ou anon legada). Nunca coloque service_role/secret no GitHub. RLS verifica a lista privada de administradores em todas as operações do CRM e de escrita.
4. Execute também as migrações `supabase/harden_admin_access.sql` e `supabase/limit_public_inquiries.sql` (já aplicadas ao projeto atual). O formulário limita a três solicitações por e-mail e 60 no total por hora; não possui CAPTCHA. Teste com sessão anônima, conta comum e conta admin. Revise política de privacidade e retenção LGPD. O bucket é público para fotos comerciais; não coloque documentos privados nele.
5. Execute a migração também em bancos existentes em `supabase/add_seasonal_rentals.sql` para habilitar os anúncios de temporada. Ela classifica os anúncios anteriores como venda.
6. Execute `supabase/canonical_condominiums.sql` para padronizar os nomes e habilitar a lista de condomínios no painel.
7. Execute `supabase/add_stay_prices.sql` para habilitar os valores separados por estadia de temporada.
8. Publicação: integre a branch à main quando estiver validada e configure GitHub Pages para main/root. Acesse admin.html. Sem config a vitrine usa o catálogo estático migrado e o formulário original Formspree; o painel não permite login ou gravações. Com config, falhas do banco não retornam para dados antigos.
## Operação
- Imóveis: cadastro, edição, preço, situação, fotos (JPEG/PNG/WebP até 5 MB), descrição, condomínio e localização, exclusão. Ao remover anúncio, fotos já públicas podem permanecer no storage; limpe arquivos órfãos no Supabase. Remover foto do anúncio não revoga sua URL pública.
- No cadastro do imóvel, selecione um condomínio da lista. Escolha “Via urbana” para imóveis fora de condomínio ou “Cadastrar novo condomínio” para adicionar um nome à lista.
- Para anúncios de temporada, selecione as estadias disponíveis e informe o valor de cada opção. Réveillon e Carnaval são pacotes de cinco diárias. Os cadastros antigos com um único preço de temporada são exibidos por diária.
- Clientes: contatos manuais e solicitações do site; etapas comerciais, imóvel vinculado, valor negociado, edição e exclusão com confirmação. Excluir cliente também exclui seu histórico.
- Histórico: data, canal, registro e próxima ação; ordenado por data. Painel mostra totais da carteira, clientes em negociação, fechados, conversão (fechados / total) e soma dos valores de negócios fechados informados.
- Sem login simulado. Senhas são processadas pelo Supabase Auth; sessão e refresh pelo SDK, com políticas RLS no banco. Não há cadastro público de administradores. A chave de publicação é pública.
## Verificação recomendada
Testar catálogo e filtros em celular, login válido/inválido, rejeição de usuário não administrador, CRUD de imóveis, upload, envio público sem leitura de leads, histórico, logout e RLS diretamente via API. Testar antes de mesclar. 
