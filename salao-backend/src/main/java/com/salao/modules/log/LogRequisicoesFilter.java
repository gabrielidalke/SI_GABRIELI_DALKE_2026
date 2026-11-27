package com.salao.modules.log;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.util.ContentCachingResponseWrapper;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

// Tela "Registros": toda inclusão, alteração ou exclusão que deu certo nos cadastros vira um log
// (CRIOU / EDITOU / EXCLUIU, e as ações das telas: CONFIRMOU, CANCELOU, PAGOU...).
// Nota de Entrada e Pedido de Compra já registram no próprio serviço, com a chave da nota.
@Slf4j
@Component
@RequiredArgsConstructor
public class LogRequisicoesFilter extends OncePerRequestFilter {

    private static final Set<String> JA_REGISTRAM_NO_SERVICO = Set.of("notas-entrada", "pedidos-compra", "contas-pagar-avulsa", "notas-saida", "notas-servico", "logs");

    private static final Map<String, String> ENTIDADES = Map.ofEntries(
            Map.entry("agendamentos", "Agendamentos"),
            Map.entry("categorias", "Categorias"),
            Map.entry("cidades", "Cidades"),
            Map.entry("classificacoes-conta", "Classificações de Conta"),
            Map.entry("clientes", "Clientes"),
            Map.entry("condicoes-pagamento", "Condições de Pagamento"),
            Map.entry("contas-pagar", "Contas a Pagar"),
            Map.entry("contas-receber", "Contas a Receber"),
            Map.entry("estados", "Estados"),
            Map.entry("estoque", "Estoque"),
            Map.entry("formas-pagamento", "Formas de Pagamento"),
            Map.entry("fornecedores", "Fornecedores"),
            Map.entry("funcionarios", "Funcionários"),
            Map.entry("funcoes", "Funções"),
            Map.entry("marcas", "Marcas"),
            Map.entry("ncm-sh", "NCM/SH"),
            Map.entry("notas-fiscais-saida", "Notas Fiscais de Saída"),
            Map.entry("notas-fiscais-servico", "Notas Fiscais de Serviço"),
            Map.entry("paises", "Países"),
            Map.entry("parcelas", "Parcelas"),
            Map.entry("produtos", "Produtos"),
            Map.entry("servicos", "Serviços"),
            Map.entry("transportadoras", "Transportadoras"),
            Map.entry("unidades-medida", "Unidades de Medida"),
            Map.entry("vendas", "Vendas"));

    // Última parte da URL (POST /api/contas-pagar/5/pagar) -> ação do log
    private static final Map<String, String> ACOES_DE_TELA = Map.of(
            "cancelar", "CANCELOU", "confirmar", "CONFIRMOU", "pagar", "PAGOU", "receber", "RECEBEU",
            "concluir", "CONCLUIU", "validar", "VALIDOU", "gerar-nfe", "GEROU", "transporte", "EDITOU");

    // Primeiro texto "de nome" da resposta, para a descrição ficar "Criou Clientes: Maria"
    private static final Pattern NOME = Pattern.compile(
            "\"(nome|cliente|fornecedor|marca|categoria|produto|servico|condicao|formaPagamento|funcao|pais|estado|cidade"
                    + "|unidadeMedida|classificacao|descricao|ncm)\"\\s*:\\s*\"([^\"]{1,80})\"");
    private static final Pattern ID = Pattern.compile("^\\{\\s*\"id\"\\s*:\\s*(\\d+)");

    private final LogSistemaService logService;

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String metodo = request.getMethod();
        if (!("POST".equals(metodo) || "PUT".equals(metodo) || "DELETE".equals(metodo) || "PATCH".equals(metodo))) return true;
        String[] partes = partes(request);
        return partes.length < 2 || !"api".equals(partes[0]) || JA_REGISTRAM_NO_SERVICO.contains(partes[1]);
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        ContentCachingResponseWrapper resposta = new ContentCachingResponseWrapper(response);
        try {
            chain.doFilter(request, resposta);
            if (resposta.getStatus() >= 200 && resposta.getStatus() < 300) registrar(request, resposta);
        } finally {
            resposta.copyBodyToResponse();
        }
    }

    private void registrar(HttpServletRequest request, ContentCachingResponseWrapper resposta) {
        try {
            String[] partes = partes(request);
            String entidade = ENTIDADES.getOrDefault(partes[1], partes[1]);
            String ultima = partes[partes.length - 1];
            String acao = switch (request.getMethod()) {
                case "DELETE" -> "EXCLUIU";
                case "PUT", "PATCH" -> ACOES_DE_TELA.getOrDefault(ultima, "EDITOU");
                default -> ACOES_DE_TELA.getOrDefault(ultima, "CRIOU");
            };
            String corpo = new String(resposta.getContentAsByteArray(), StandardCharsets.UTF_8);
            String id = partes.length > 2 && partes[2].matches("\\d+") ? partes[2] : grupo(ID, corpo, 1);
            String nome = grupo(NOME, corpo, 2);

            StringBuilder descricao = new StringBuilder(verbo(acao)).append(' ').append(entidade);
            if (nome != null) descricao.append(": ").append(nome);
            if (id != null) descricao.append(" (#").append(id).append(')');
            logService.registrar(entidade.length() > 40 ? entidade.substring(0, 40) : entidade, acao,
                    descricao.length() > 300 ? descricao.substring(0, 300) : descricao.toString());
        } catch (Exception e) {
            // o log nunca pode derrubar a operação que já deu certo
            log.warn("Não foi possível gravar o log de {} {}: {}", request.getMethod(), request.getRequestURI(), e.getMessage());
        }
    }

    private static String verbo(String acao) {
        return switch (acao) {
            case "CRIOU" -> "Criou";
            case "EDITOU" -> "Editou";
            case "EXCLUIU" -> "Excluiu";
            case "CANCELOU" -> "Cancelou";
            case "CONFIRMOU" -> "Confirmou";
            case "PAGOU" -> "Pagou";
            case "RECEBEU" -> "Recebeu";
            case "CONCLUIU" -> "Concluiu";
            case "VALIDOU" -> "Validou";
            default -> "Gerou";
        };
    }

    private static String grupo(Pattern p, String texto, int g) {
        Matcher m = p.matcher(texto);
        return m.find() ? m.group(g) : null;
    }

    private static String[] partes(HttpServletRequest request) {
        String caminho = request.getRequestURI().substring(request.getContextPath().length());
        return caminho.replaceAll("^/+|/+$", "").split("/+");
    }
}
