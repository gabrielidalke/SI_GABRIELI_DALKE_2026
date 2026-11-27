package com.salao;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assumptions.assumeTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Nota de Saída e Nota de Serviço como documentos (06/11/2026): chave Modelo + Série + Número + Cliente,
 * PENDENTE -> CONFERIDA (contas a receber com tipo; a de saída baixa o estoque) -> CANCELADA com motivo.
 *
 * Roda contra o banco DESCARTÁVEL salao_scratch (veja NotaEntradaFluxoTest):
 *   ./mvnw test -Dtest=NotasSaidaServicoTest -Dsalao.integracao=true
 */
@EnabledIfSystemProperty(named = "salao.integracao", matches = "true")
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:postgresql://localhost:5432/salao_scratch",
        "spring.flyway.enabled=false",
        "spring.jpa.show-sql=false"
})
@AutoConfigureMockMvc
class NotasSaidaServicoTest {

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;

    private long cliente, shampoo, corte, condicao3060;
    private final LocalDate hoje = LocalDate.now();

    @BeforeEach
    void preparaBancoDescartavel() {
        assumeTrue("salao_scratch".equals(jdbc.queryForObject("select current_database()", String.class)));
        jdbc.execute("""
                truncate table notas_saida_itens, notas_saida, notas_servico_itens, notas_servico,
                    contas_pagar, contas_receber, movimentacoes_estoque, notas_entrada_itens, notas_entrada,
                    pedidos_compra_itens, pedidos_compra, venda_itens, vendas, agendamento_servicos, agendamentos,
                    clientes, produtos, servicos, parcelas, condicoes_pagamento, formas_pagamento, logs_sistema
                    restart identity cascade
                """);
        long pix = id("insert into formas_pagamento(forma_pagamento) values ('Pix') returning id");
        condicao3060 = id("insert into condicoes_pagamento(condicao, multa, juro, desconto) values ('30/60', 2, 1, 0) returning id");
        jdbc.update("insert into parcelas(numero_parcela, dias_vencimento, percentual, forma_pagamento_id, condicao_pagamento_id) values (1, 30, 50, ?, ?)", pix, condicao3060);
        jdbc.update("insert into parcelas(numero_parcela, dias_vencimento, percentual, forma_pagamento_id, condicao_pagamento_id) values (2, 60, 50, ?, ?)", pix, condicao3060);
        cliente = id("insert into clientes(nome, condicao_pagamento_id) values ('Maria Souza', " + condicao3060 + ") returning id");
        shampoo = id("insert into produtos(nome, preco_venda, quantidade, custo_medio) values ('Shampoo 300ml', 35, 10, 20) returning id");
        corte = id("insert into servicos(nome, duracao_min, preco) values ('Corte feminino', 60, 80) returning id");
    }

    @Test
    void notaDeSaidaBaixaEstoqueGeraContasDeProdutoECancelaEstornando() throws Exception {
        // 3 x R$ 35,00 com R$ 5,00 de desconto por unidade + R$ 10,00 de frete = 90 + 10 = 100
        enviar("/api/notas-saida", nota("55", "001", "123", shampoo, 3, "35", "5", ",\"valorFrete\":10,\"tipoFrete\":\"OUT\""))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.serie").value("1"))
                .andExpect(jsonPath("$.situacao").value("PENDENTE"))
                .andExpect(jsonPath("$.tipoFrete").value("OUT"))
                .andExpect(jsonPath("$.itens[0].descontoValor").value(15.0))
                .andExpect(jsonPath("$.itens[0].valorUnitarioLiquido").value(30.0))
                .andExpect(jsonPath("$.valorTotal").value(100.0));
        assertEquals(10, estoque(shampoo)); // pendente não mexe no estoque

        String chave = "/api/notas-saida/55/1/123/" + cliente;
        mvc.perform(post(chave + "/confirmar"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.situacao").value("CONFERIDA"))
                .andExpect(jsonPath("$.dataSaida").value(hoje.toString()))
                .andExpect(jsonPath("$.contasReceber.length()").value(2))
                .andExpect(jsonPath("$.contasReceber[0].tipoNota").value("PRODUTO"))
                .andExpect(jsonPath("$.contasReceber[0].valor").value(50.0))
                .andExpect(jsonPath("$.contasReceber[0].formaPagamento.formaPagamento").value("Pix"))
                .andExpect(jsonPath("$.contasReceber[1].dataVencimento").value(hoje.minusDays(2).plusDays(60).toString())); // vence a partir da emissão
        mvc.perform(get("/api/notas-saida")).andExpect(jsonPath("$[0].situacao").value("CONFERIDA"));
        assertEquals(7, estoque(shampoo));

        // conferida não é mais editada
        mvc.perform(put(chave).contentType(MediaType.APPLICATION_JSON).content(nota("55", "1", "123", shampoo, 1, "35", "0", "")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensagem").value("A nota está com situação CONFERIDA e não pode mais ser editada."));

        mvc.perform(post(chave + "/cancelar").contentType(MediaType.APPLICATION_JSON).content("{\"motivo\":\"\"}"))
                .andExpect(status().isBadRequest());
        mvc.perform(post(chave + "/cancelar").contentType(MediaType.APPLICATION_JSON).content("{\"motivo\":\"Cliente desistiu\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.situacao").value("CANCELADA"))
                .andExpect(jsonPath("$.motivoCancelamento").value("Cliente desistiu"))
                .andExpect(jsonPath("$.contasReceber[0].situacao").value("CANCELADA"));
        assertEquals(10, estoque(shampoo));
    }

    @Test
    void saidaSemSaldoOuComContaRecebidaEhBarrada() throws Exception {
        enviar("/api/notas-saida", nota("55", "1", "200", shampoo, 11, "35", "0", "")).andExpect(status().isCreated());
        mvc.perform(post("/api/notas-saida/55/1/200/" + cliente + "/confirmar"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensagem").value("Saldo insuficiente do produto Shampoo 300ml: disponível 10, solicitado 11."));
        assertEquals(10, estoque(shampoo));

        enviar("/api/notas-saida", nota("55", "1", "201", shampoo, 1, "35", "0", "")).andExpect(status().isCreated());
        mvc.perform(post("/api/notas-saida/55/1/201/" + cliente + "/confirmar")).andExpect(status().isOk());
        long conta = id("select id from contas_receber where nota_numero = '201' order by numero_parcela limit 1");
        mvc.perform(post("/api/contas-receber/" + conta + "/receber").contentType(MediaType.APPLICATION_JSON)
                .content("{\"data\":\"" + hoje + "\"}")).andExpect(status().isOk());
        mvc.perform(post("/api/notas-saida/55/1/201/" + cliente + "/cancelar").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"motivo\":\"teste\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensagem").value("Há contas a receber já recebidas para esta nota: não é possível cancelá-la."));
    }

    @Test
    void notaDeServicoGeraContasDeServicoSemMexerNoEstoque() throws Exception {
        enviar("/api/notas-servico", nota("1", "1", "10", corte, 2, "80", "10", "")) // 2 x (80 - 10) = 140
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.valorTotal").value(140.0))
                .andExpect(jsonPath("$.itens[0].descricao").value("Corte feminino"));
        mvc.perform(post("/api/notas-servico/1/1/10/" + cliente + "/confirmar"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.contasReceber[0].tipoNota").value("SERVICO"))
                .andExpect(jsonPath("$.contasReceber[0].descricao").value("Nota de Serviço 10/1 (mod. 1) - Parcela 1/2"));
        assertEquals(2, jdbc.queryForObject("select count(*) from contas_receber where tipo_nota = 'SERVICO'", Integer.class));
        assertEquals(10, estoque(shampoo));
        mvc.perform(get("/api/logs")).andExpect(jsonPath("$[0].entidade").value("Notas de Serviço"));
    }

    @Test
    void regrasDaChaveDosItensEDasDatas() throws Exception {
        enviar("/api/notas-saida", nota("55", "1234", "1", shampoo, 1, "35", "0", ""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensagem").value("A Série da nota fiscal tem no máximo 3 dígitos (só números)."));
        enviar("/api/notas-saida", nota("55", "1", "1", shampoo, 1, "35", "0", "").replace("\"itens\":[", "\"itens\":[],\"x\":["))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensagem").value("Adicione ao menos um item."));
        enviar("/api/notas-saida", nota("55", "1", "1", shampoo, 1, "35", "0", ",\"dataSaida\":\"" + hoje.minusDays(10) + "\""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensagem").value("A Data de Saída não pode ser anterior à Data de Emissão."));
        enviar("/api/notas-saida", nota("55", "1", "1", shampoo, 1, "35", "40", ""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensagem").value("Produto Shampoo 300ml: o desconto não pode ser maior que o valor unitário."));

        enviar("/api/notas-saida", nota("55", "1", "1", shampoo, 1, "35", "0", "")).andExpect(status().isCreated());
        enviar("/api/notas-saida", nota("55", "01", "1", shampoo, 1, "35", "0", ""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensagem").value("Já existe uma Nota de Saída com este Modelo / Série / Número para este cliente."));

        // sem condição de pagamento a nota é salva, mas não é conferida
        enviar("/api/notas-saida", nota("55", "1", "2", shampoo, 1, "35", "0", "").replace("\"condicaoPagamentoId\":" + condicao3060, "\"condicaoPagamentoId\":null"))
                .andExpect(status().isCreated());
        mvc.perform(post("/api/notas-saida/55/1/2/" + cliente + "/confirmar"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensagem").value("A nota de saída não possui uma condição de pagamento."));
    }

    // ------------------------------------------------------------------ auxiliares

    private String nota(String modelo, String serie, String numero, long item, int qtd, String vu, String descUnit, String extras) {
        return """
                {"modelo":"%s","serie":"%s","numero":"%s","clienteId":%d,"dataEmissao":"%s","condicaoPagamentoId":%d,
                 "itens":[{"itemId":%d,"quantidade":%d,"valorUnitario":%s,"descontoUnitario":%s}]%s}"""
                .formatted(modelo, serie, numero, cliente, hoje.minusDays(2), condicao3060, item, qtd, vu, descUnit, extras);
    }

    private ResultActions enviar(String url, String json) throws Exception {
        return mvc.perform(post(url).contentType(MediaType.APPLICATION_JSON).content(json));
    }

    private int estoque(long produto) {
        return jdbc.queryForObject("select quantidade from produtos where id = " + produto, Integer.class);
    }

    private long id(String sql) {
        return jdbc.queryForObject(sql, Long.class);
    }
}
